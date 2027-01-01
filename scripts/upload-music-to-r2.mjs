#!/usr/bin/env node
/**
 * Upload local public/music/*.m4a tracks to a Cloudflare R2 bucket.
 *
 * One-time migration steps (requires Cloudflare account access):
 *   1. Create bucket:
 *        pnpm dlx wrangler@4 r2 bucket create dionys-music
 *   2. Upload all tracks (dry-run first, then pass --upload):
 *        node scripts/upload-music-to-r2.mjs --bucket=dionys-music
 *        node scripts/upload-music-to-r2.mjs --bucket=dionys-music --upload
 *   3. In Cloudflare Pages -> dionys-blog -> Settings -> Bindings -> R2 bucket:
 *        Variable name: MUSIC_BUCKET   |   Bucket: dionys-music
 *      Update public/_routes.json to:
 *        { "version": 1, "include": ["/api/*", "/music/*"], "exclude": ["/music/cover/*"] }
 *      Re-deploy (or trigger a new push). functions/music/[file].ts will
 *      automatically serve from R2 (response header: x-audio-origin: r2).
 *   4. Once verified live, you may safely remove public/music/*.m4a from Git
 *      (keep public/music/cover/*.jpg for static cover thumbnails).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const upload = args.includes("--upload");
const bucketArg = args.find((arg) => arg.startsWith("--bucket="));
const bucket = bucketArg ? bucketArg.split("=", 2)[1] : "dionys-music";

const musicDir = path.resolve("public/music");
if (!fs.existsSync(musicDir)) {
  console.error(`music dir not found: ${musicDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(musicDir)
  .filter((name) => name.endsWith(".m4a"))
  .sort();

let totalBytes = 0;
for (const file of files) {
  const fullPath = path.join(musicDir, file);
  const size = fs.statSync(fullPath).size;
  totalBytes += size;
  const key = `${bucket}/music/${file}`;
  const mb = (size / 1024 / 1024).toFixed(2);
  if (!upload) {
    console.log(`[dry-run] wrangler r2 object put ${key} --file=${fullPath} --content-type=audio/mp4 --cache-control="public, max-age=31536000, immutable" (${mb} MB)`);
    continue;
  }
  console.log(`[upload] ${file} (${mb} MB) -> ${key}`);
  execFileSync(
    "pnpm",
    [
      "dlx",
      "wrangler@4",
      "r2",
      "object",
      "put",
      key,
      `--file=${fullPath}`,
      "--content-type=audio/mp4",
      "--cache-control=public, max-age=31536000, immutable",
      "--remote",
    ],
    { stdio: "inherit" },
  );
}

console.log(
  `\n${upload ? "Uploaded" : "Ready to upload"} ${files.length} track(s), ${(totalBytes / 1024 / 1024).toFixed(2)} MB total.` +
    (upload ? "" : " Re-run with --upload to push to R2."),
);
