import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const POSTS_MEDIA_DIR = path.resolve(process.cwd(), "public/assets/posts");
const THUMB_WIDTH = 840;
const THUMB_SM_WIDTH = 640;
const THUMB_XS_WIDTH = 480;
const MIN_SOURCE_WIDTH = 900;
const SIZE_RATIO_LIMIT = 0.85;
const AVIF_QUALITY = 68;
const AVIF_XS_QUALITY = 58;
const AVIF_EFFORT = 4;
const CONCURRENCY = 4;
const SOURCE_EXTS = new Set([".jpg", ".jpeg", ".webp"]);
const SOURCE_EXT_RE = /\.(jpe?g|webp)$/i;
const FORCE = process.argv.includes("--force");

async function walkSources(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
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

function isFresh(targetPath, sourceMtimeMs) {
  if (FORCE || !fs.existsSync(targetPath)) return false;
  return fs.statSync(targetPath).mtimeMs >= sourceMtimeMs;
}

async function processFile(filePath, stats) {
  const isWebpSource = path.extname(filePath).toLowerCase() === ".webp";
  const thumbWebpPath = getThumbPath(filePath, ".thumb.webp");
  const thumbAvifPath = getThumbPath(filePath, ".thumb.avif");
  const thumbSmAvifPath = getThumbPath(filePath, ".thumb-640.avif");
  const thumbXsAvifPath = getThumbPath(filePath, ".thumb-480.avif");
  const origStat = await fsp.stat(filePath);

  const webpFresh = isWebpSource || isFresh(thumbWebpPath, origStat.mtimeMs);
  const avifFresh = isFresh(thumbAvifPath, origStat.mtimeMs);
  const smAvifFresh = isFresh(thumbSmAvifPath, origStat.mtimeMs);
  const xsAvifFresh = isFresh(thumbXsAvifPath, origStat.mtimeMs);

  if (webpFresh && avifFresh && smAvifFresh && xsAvifFresh) {
    const [wStat, aStat, sStat, xStat] = await Promise.all([
      !isWebpSource && fs.existsSync(thumbWebpPath)
        ? fsp.stat(thumbWebpPath)
        : Promise.resolve({ size: 0 }),
      fs.existsSync(thumbAvifPath)
        ? fsp.stat(thumbAvifPath)
        : Promise.resolve({ size: 0 }),
      fs.existsSync(thumbSmAvifPath)
        ? fsp.stat(thumbSmAvifPath)
        : Promise.resolve({ size: 0 }),
      fs.existsSync(thumbXsAvifPath)
        ? fsp.stat(thumbXsAvifPath)
        : Promise.resolve({ size: 0 }),
    ]);
    stats.skipped += 1;
    stats.origBytes += origStat.size;
    stats.thumbBytes += wStat.size;
    stats.avifBytes += aStat.size;
    stats.smAvifBytes += sStat.size;
    stats.xsAvifBytes += xStat.size;
    return;
  }

  const input = await fsp.readFile(filePath);
  const meta = await sharp(input).metadata();
  const orientation = meta.orientation ?? 1;
  const width =
    orientation >= 5 && orientation <= 8 ? (meta.height ?? 0) : (meta.width ?? 0);

  if (width <= MIN_SOURCE_WIDTH) {
    stats.ignoredSmall += 1;
    return;
  }

  let webpBytes = 0;
  let wroteAny = false;

  if (!isWebpSource) {
    if (webpFresh) {
      webpBytes = (await fsp.stat(thumbWebpPath)).size;
    } else {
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

      if (webpBuffer.length < origStat.size * SIZE_RATIO_LIMIT) {
        await fsp.writeFile(thumbWebpPath, webpBuffer);
        webpBytes = webpBuffer.length;
        stats.generated += 1;
        wroteAny = true;
      } else {
        stats.ignoredLarger += 1;
      }
    }
  }

  const fallbackBytes = webpBytes > 0 ? webpBytes : origStat.size;

  let avifBytes = 0;
  if (avifFresh) {
    avifBytes = fs.existsSync(thumbAvifPath)
      ? (await fsp.stat(thumbAvifPath)).size
      : 0;
  } else {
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
      stats.avifGenerated += 1;
      wroteAny = true;
    } else if (fs.existsSync(thumbAvifPath)) {
      await fsp.unlink(thumbAvifPath);
    }
  }

  let smAvifBytes = 0;
  if (smAvifFresh) {
    smAvifBytes = fs.existsSync(thumbSmAvifPath)
      ? (await fsp.stat(thumbSmAvifPath)).size
      : 0;
  } else {
    const smAvifBuffer = await sharp(input)
      .rotate()
      .resize({
        width: THUMB_SM_WIDTH,
        withoutEnlargement: true,
        kernel: "lanczos3",
      })
      .avif({
        quality: AVIF_QUALITY,
        effort: AVIF_EFFORT,
      })
      .toBuffer();
    const smLimit = avifBytes > 0 ? avifBytes : fallbackBytes;
    if (smAvifBuffer.length < smLimit) {
      await fsp.writeFile(thumbSmAvifPath, smAvifBuffer);
      smAvifBytes = smAvifBuffer.length;
      stats.smAvifGenerated += 1;
      wroteAny = true;
    } else if (fs.existsSync(thumbSmAvifPath)) {
      await fsp.unlink(thumbSmAvifPath);
    }
  }

  let xsAvifBytes = 0;
  if (xsAvifFresh) {
    xsAvifBytes = fs.existsSync(thumbXsAvifPath)
      ? (await fsp.stat(thumbXsAvifPath)).size
      : 0;
  } else {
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
      stats.xsAvifGenerated += 1;
      wroteAny = true;
    } else if (fs.existsSync(thumbXsAvifPath)) {
      await fsp.unlink(thumbXsAvifPath);
    }
  }

  if (!wroteAny) {
    stats.skipped += 1;
  }
  stats.origBytes += origStat.size;
  stats.thumbBytes += webpBytes;
  stats.avifBytes += avifBytes;
  stats.smAvifBytes += smAvifBytes;
  stats.xsAvifBytes += xsAvifBytes;
}

async function main() {
  const start = Date.now();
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
        await processFile(files[index], stats);
      }
    },
  );
  await Promise.all(workers);

  if (
    stats.generated > 0 ||
    stats.avifGenerated > 0 ||
    stats.smAvifGenerated > 0 ||
    stats.xsAvifGenerated > 0
  ) {
    const astroDataStore = path.resolve(
      process.cwd(),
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
    `[generate-image-thumbs] ${files.length} source image(s): webpGen=${stats.generated}, avifGen=${stats.avifGenerated}, avif640Gen=${stats.smAvifGenerated}, avif480Gen=${stats.xsAvifGenerated}, skipped=${stats.skipped}, small=${stats.ignoredSmall}, larger=${stats.ignoredLarger} | orig=${origMB}MB, webp840=${thumbMB}MB, avif840=${avifMB}MB, avif640=${smAvifMB}MB, avif480=${xsAvifMB}MB in ${elapsed}s`,
  );
}

main().catch((err) => {
  console.error("[generate-image-thumbs] failed:", err);
  process.exit(1);
});
