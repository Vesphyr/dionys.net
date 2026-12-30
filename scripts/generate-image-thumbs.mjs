import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const POSTS_MEDIA_DIR = path.resolve(ROOT, "public/assets/posts");
const MANIFEST_PATH = path.resolve(ROOT, ".cache/image-thumbs-manifest.json");
const CACHE_VERSION = 1;
const THUMB_WIDTH = 840;
const THUMB_SM_WIDTH = 640;
const THUMB_XS_WIDTH = 480;
const MIN_SOURCE_WIDTH = 900;
const SIZE_RATIO_LIMIT = 0.85;
const AVIF_QUALITY = 58;
const AVIF_SM_QUALITY = 58;
const AVIF_XS_QUALITY = 58;
const AVIF_EFFORT = 4;
const CONCURRENCY = 4;
const SOURCE_EXTS = new Set([".jpg", ".jpeg", ".webp"]);
const SOURCE_EXT_RE = /\.(jpe?g|webp)$/i;
const EXCLUDED_TOP_DIRS = new Set(["trader-manual"]);
const THUMB_FILE_RE = /\.thumb(?:-\d+)?\.(?:webp|avif)$/i;
const FORCE = process.argv.includes("--force");

const CONFIG_SIG = JSON.stringify({
  CACHE_VERSION,
  THUMB_WIDTH,
  THUMB_SM_WIDTH,
  THUMB_XS_WIDTH,
  MIN_SOURCE_WIDTH,
  SIZE_RATIO_LIMIT,
  AVIF_QUALITY,
  AVIF_SM_QUALITY,
  AVIF_XS_QUALITY,
  AVIF_EFFORT,
});

async function cleanupExcludedThumbs() {
  let removed = 0;
  for (const name of EXCLUDED_TOP_DIRS) {
    const targetDir = path.join(POSTS_MEDIA_DIR, name);
    if (!fs.existsSync(targetDir)) continue;
    const entries = await fsp.readdir(targetDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && THUMB_FILE_RE.test(entry.name)) {
        await fsp.unlink(path.join(targetDir, entry.name));
        removed += 1;
      }
    }
  }
  return removed;
}

async function walkSources(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (dir === POSTS_MEDIA_DIR && EXCLUDED_TOP_DIRS.has(entry.name)) {
        continue;
      }
      files.push(...(await walkSources(fullPath)));
    } else if (
      entry.isFile() &&
      !entry.name.endsWith(".thumb.webp") &&
      SOURCE_EXTS.has(path.extname(entry.name).toLowerCase())
    ) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function getThumbPath(filePath, suffix = ".thumb.webp") {
  return filePath.replace(SOURCE_EXT_RE, suffix);
}

function sha1Hex(buffer) {
  return crypto.createHash("sha1").update(buffer).digest("hex");
}

function toRelPosix(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join("/");
}

async function loadManifest() {
  if (FORCE || !fs.existsSync(MANIFEST_PATH)) {
    return { configSig: CONFIG_SIG, entries: {} };
  }
  try {
    const parsed = JSON.parse(await fsp.readFile(MANIFEST_PATH, "utf-8"));
    if (parsed?.configSig === CONFIG_SIG && parsed?.entries) {
      return parsed;
    }
  } catch {
    // Ignore corrupted cache manifest and regenerate cleanly.
  }
  return { configSig: CONFIG_SIG, entries: {} };
}

async function saveManifest(manifest) {
  await fsp.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await fsp.writeFile(MANIFEST_PATH, JSON.stringify(manifest), "utf-8");
}

function allOutputsExist(outputs) {
  if (!Array.isArray(outputs)) return false;
  return outputs.every((rel) => fs.existsSync(path.resolve(ROOT, rel)));
}

async function processFile(filePath, stats, oldEntries, nextEntries) {
  const relKey = toRelPosix(filePath);
  const isWebpSource = path.extname(filePath).toLowerCase() === ".webp";
  const thumbWebpPath = getThumbPath(filePath, ".thumb.webp");
  const thumbAvifPath = getThumbPath(filePath, ".thumb.avif");
  const thumbSmAvifPath = getThumbPath(filePath, ".thumb-640.avif");
  const thumbXsAvifPath = getThumbPath(filePath, ".thumb-480.avif");

  const input = await fsp.readFile(filePath);
  const sha1 = sha1Hex(input);
  const origSize = input.length;

  const cached = oldEntries[relKey];
  if (
    !FORCE &&
    cached &&
    cached.sha1 === sha1 &&
    allOutputsExist(cached.outputs)
  ) {
    nextEntries[relKey] = cached;
    if (cached.ignoredSmall) {
      stats.ignoredSmall += 1;
      return;
    }
    stats.skipped += 1;
    stats.origBytes += origSize;
    stats.thumbBytes += cached.webpBytes ?? 0;
    stats.avifBytes += cached.avifBytes ?? 0;
    stats.smAvifBytes += cached.smAvifBytes ?? 0;
    stats.xsAvifBytes += cached.xsAvifBytes ?? 0;
    return;
  }

  const meta = await sharp(input).metadata();
  const orientation = meta.orientation ?? 1;
  const width =
    orientation >= 5 && orientation <= 8
      ? (meta.height ?? 0)
      : (meta.width ?? 0);

  if (width <= MIN_SOURCE_WIDTH) {
    stats.ignoredSmall += 1;
    nextEntries[relKey] = { sha1, ignoredSmall: true, outputs: [] };
    return;
  }

  const outputs = [];
  let webpBytes = 0;

  if (!isWebpSource) {
    const webpBuffer = await sharp(input)
      .rotate()
      .resize({
        width: THUMB_WIDTH,
        withoutEnlargement: true,
        kernel: "lanczos3",
      })
      .webp({
        quality: 88,
        effort: 6,
        smartSubsample: true,
      })
      .toBuffer();

    if (webpBuffer.length < origSize * SIZE_RATIO_LIMIT) {
      await fsp.writeFile(thumbWebpPath, webpBuffer);
      webpBytes = webpBuffer.length;
      outputs.push(toRelPosix(thumbWebpPath));
      stats.generated += 1;
    } else {
      if (fs.existsSync(thumbWebpPath)) await fsp.unlink(thumbWebpPath);
      stats.ignoredLarger += 1;
    }
  }

  const fallbackBytes = webpBytes > 0 ? webpBytes : origSize;

  let avifBytes = 0;
  const avifBuffer = await sharp(input)
    .rotate()
    .resize({
      width: THUMB_WIDTH,
      withoutEnlargement: true,
      kernel: "lanczos3",
    })
    .avif({
      quality: AVIF_QUALITY,
      effort: AVIF_EFFORT,
    })
    .toBuffer();
  if (avifBuffer.length < fallbackBytes) {
    await fsp.writeFile(thumbAvifPath, avifBuffer);
    avifBytes = avifBuffer.length;
    outputs.push(toRelPosix(thumbAvifPath));
    stats.avifGenerated += 1;
  } else if (fs.existsSync(thumbAvifPath)) {
    await fsp.unlink(thumbAvifPath);
  }

  let smAvifBytes = 0;
  const smAvifBuffer = await sharp(input)
    .rotate()
    .resize({
      width: THUMB_SM_WIDTH,
      withoutEnlargement: true,
      kernel: "lanczos3",
    })
    .avif({
      quality: AVIF_SM_QUALITY,
      effort: AVIF_EFFORT,
    })
    .toBuffer();
  const smLimit = avifBytes > 0 ? avifBytes : fallbackBytes;
  if (smAvifBuffer.length < smLimit) {
    await fsp.writeFile(thumbSmAvifPath, smAvifBuffer);
    smAvifBytes = smAvifBuffer.length;
    outputs.push(toRelPosix(thumbSmAvifPath));
    stats.smAvifGenerated += 1;
  } else if (fs.existsSync(thumbSmAvifPath)) {
    await fsp.unlink(thumbSmAvifPath);
  }

  let xsAvifBytes = 0;
  const xsAvifBuffer = await sharp(input)
    .rotate()
    .resize({
      width: THUMB_XS_WIDTH,
      withoutEnlargement: true,
      kernel: "lanczos3",
    })
    .avif({
      quality: AVIF_XS_QUALITY,
      effort: AVIF_EFFORT,
    })
    .toBuffer();
  const xsLimit =
    smAvifBytes > 0 ? smAvifBytes : avifBytes > 0 ? avifBytes : fallbackBytes;
  if (xsAvifBuffer.length < xsLimit) {
    await fsp.writeFile(thumbXsAvifPath, xsAvifBuffer);
    xsAvifBytes = xsAvifBuffer.length;
    outputs.push(toRelPosix(thumbXsAvifPath));
    stats.xsAvifGenerated += 1;
  } else if (fs.existsSync(thumbXsAvifPath)) {
    await fsp.unlink(thumbXsAvifPath);
  }

  nextEntries[relKey] = {
    sha1,
    webpBytes,
    avifBytes,
    smAvifBytes,
    xsAvifBytes,
    outputs,
  };
  stats.origBytes += origSize;
  stats.thumbBytes += webpBytes;
  stats.avifBytes += avifBytes;
  stats.smAvifBytes += smAvifBytes;
  stats.xsAvifBytes += xsAvifBytes;
}

async function main() {
  const start = Date.now();
  const removedExcluded = await cleanupExcludedThumbs();
  const manifest = await loadManifest();
  const nextEntries = {};
  const files = await walkSources(POSTS_MEDIA_DIR);
  const stats = {
    generated: 0,
    avifGenerated: 0,
    smAvifGenerated: 0,
    xsAvifGenerated: 0,
    skipped: 0,
    ignoredSmall: 0,
    ignoredLarger: 0,
    origBytes: 0,
    thumbBytes: 0,
    avifBytes: 0,
    smAvifBytes: 0,
    xsAvifBytes: 0,
  };

  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(CONCURRENCY, files.length) },
    async () => {
      while (cursor < files.length) {
        const index = cursor++;
        await processFile(files[index], stats, manifest.entries, nextEntries);
      }
    },
  );
  await Promise.all(workers);

  await saveManifest({ configSig: CONFIG_SIG, entries: nextEntries });

  if (
    stats.generated > 0 ||
    stats.avifGenerated > 0 ||
    stats.smAvifGenerated > 0 ||
    stats.xsAvifGenerated > 0
  ) {
    const astroDataStore = path.resolve(
      ROOT,
      "node_modules/.astro/data-store.json",
    );
    if (fs.existsSync(astroDataStore)) {
      await fsp.unlink(astroDataStore);
      console.log(
        "[generate-image-thumbs] invalidated stale Astro content cache (data-store.json)",
      );
    }
  }

  const origMB = (stats.origBytes / (1024 * 1024)).toFixed(2);
  const thumbMB = (stats.thumbBytes / (1024 * 1024)).toFixed(2);
  const avifMB = (stats.avifBytes / (1024 * 1024)).toFixed(2);
  const smAvifMB = (stats.smAvifBytes / (1024 * 1024)).toFixed(2);
  const xsAvifMB = (stats.xsAvifBytes / (1024 * 1024)).toFixed(2);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  console.log(
    `[generate-image-thumbs] ${files.length} source image(s): webpGen=${stats.generated}, avifGen=${stats.avifGenerated}, avif640Gen=${stats.smAvifGenerated}, avif480Gen=${stats.xsAvifGenerated}, skipped=${stats.skipped}, small=${stats.ignoredSmall}, larger=${stats.ignoredLarger}, removedExcluded=${removedExcluded} | orig=${origMB}MB, webp840=${thumbMB}MB, avif840=${avifMB}MB, avif640=${smAvifMB}MB, avif480=${xsAvifMB}MB in ${elapsed}s`,
  );
}

main().catch((err) => {
  console.error("[generate-image-thumbs] failed:", err);
  process.exit(1);
});
