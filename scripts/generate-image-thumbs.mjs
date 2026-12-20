import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const POSTS_MEDIA_DIR = path.resolve(process.cwd(), "public/assets/posts");
const THUMB_WIDTH = 840;
const MIN_SOURCE_WIDTH = 900;
const SIZE_RATIO_LIMIT = 0.85;
const CONCURRENCY = 4;
const SOURCE_EXTS = new Set([".jpg", ".jpeg"]);
const FORCE = process.argv.includes("--force");

async function walkJpegs(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkJpegs(fullPath)));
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

function getThumbPath(filePath) {
  return filePath.replace(/\.(jpe?g)$/i, ".thumb.webp");
}

async function processFile(filePath, stats) {
  const thumbPath = getThumbPath(filePath);
  const origStat = await fsp.stat(filePath);

  if (!FORCE && fs.existsSync(thumbPath)) {
    const thumbStat = await fsp.stat(thumbPath);
    if (thumbStat.mtimeMs >= origStat.mtimeMs) {
      stats.skipped += 1;
      stats.origBytes += origStat.size;
      stats.thumbBytes += thumbStat.size;
      return;
    }
  }

  const input = await fsp.readFile(filePath);
  const meta = await sharp(input).metadata();
  const width = meta.width ?? 0;

  if (width <= MIN_SOURCE_WIDTH) {
    stats.ignoredSmall += 1;
    return;
  }

  const buffer = await sharp(input)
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

  if (buffer.length >= origStat.size * SIZE_RATIO_LIMIT) {
    stats.ignoredLarger += 1;
    return;
  }

  await fsp.writeFile(thumbPath, buffer);
  stats.generated += 1;
  stats.origBytes += origStat.size;
  stats.thumbBytes += buffer.length;
}

async function main() {
  const start = Date.now();
  const files = await walkJpegs(POSTS_MEDIA_DIR);
  const stats = {
    generated: 0,
    skipped: 0,
    ignoredSmall: 0,
    ignoredLarger: 0,
    origBytes: 0,
    thumbBytes: 0,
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

  if (stats.generated > 0) {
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
  const savedMB = ((stats.origBytes - stats.thumbBytes) / (1024 * 1024)).toFixed(2);
  const savedPct =
    stats.origBytes > 0
      ? (((stats.origBytes - stats.thumbBytes) / stats.origBytes) * 100).toFixed(1)
      : "0.0";
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  console.log(
    `[generate-image-thumbs] ${files.length} source JPEG(s): generated=${stats.generated}, skipped=${stats.skipped}, small=${stats.ignoredSmall}, larger=${stats.ignoredLarger} | ${origMB} MB -> ${thumbMB} MB (saved ${savedMB} MB, ${savedPct}%) in ${elapsed}s`,
  );
}

main().catch((err) => {
  console.error("[generate-image-thumbs] failed:", err);
  process.exit(1);
});
