// Copies the generated Zhuque font @font-face declarations into a single static
// stylesheet served from /css/font-faces.css. This keeps the (large) @font-face
// rules OUT of the bundled, render-blocking core CSS and lets the browser load them
// asynchronously. Re-run automatically as part of `pnpm build`.
//
// 输出目录刻意放在 /css/ 而不是 /fonts/：/fonts/* 在 _headers 里是 immutable 一年，
// 而这个文件名不带内容 hash，合并规则会产生两个冲突的 Cache-Control 头。
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "src/styles");
const outDir = path.join(root, "public/css");
const outFile = path.join(outDir, "font-faces.css");
const fontsDir = path.join(root, "public/assets/fonts");
const uiFontFile = path.join(fontsDir, "ZhuqueFangsong-Regular-UI.woff2");
const distCssOutFile = path.join(root, "dist/css/font-faces.css");

const sources = ["crimson-pro-fonts.css", "generated-zhuque-ui-font.css"];
const ZHUQUE_SLICE_RE =
  /\/assets\/fonts\/(ZhuqueFangsong-Regular-[A-Za-z0-9_-]+\.woff2)(?:\?v=[a-f0-9]+)?/g;
const CRIMSON_FONT_RE =
  /\/assets\/fonts\/(CrimsonPro-(?:Medium|SemiBold|Bold|Italic))\.woff2(?:\?v=[a-f0-9]+)?/g;

async function hashFileIfExists(filePath) {
  try {
    const bytes = await fs.readFile(filePath);
    return crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 8);
  } catch (err) {
    if (err?.code === "ENOENT") return "";
    throw err;
  }
}

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  const uiFontHash = await hashFileIfExists(uiFontFile);
  if (!uiFontHash) {
    throw new Error(`Missing required UI font file: ${uiFontFile}`);
  }

  let hasDist = false;
  try {
    await fs.access(path.join(root, "dist"));
    hasDist = true;
  } catch {}

  let combined = "";
  for (const name of sources) {
    const p = path.join(srcDir, name);
    const css = await fs.readFile(p, "utf-8");
    combined += `/* === ${name} === */\n${css}\n`;
  }

  const sliceNames = new Set();
  for (const match of combined.matchAll(ZHUQUE_SLICE_RE)) {
    sliceNames.add(match[1]);
  }
  const hashMap = new Map();
  for (const filename of [...sliceNames].sort()) {
    const hash = await hashFileIfExists(path.join(fontsDir, filename));
    if (hash) {
      hashMap.set(filename, hash);
    }
  }

  combined = combined.replace(ZHUQUE_SLICE_RE, (full, filename) => {
    const hash = hashMap.get(filename);
    return hash ? `/assets/fonts/${filename}?v=${hash}` : full;
  });

  const crimsonBases = new Set();
  for (const match of combined.matchAll(CRIMSON_FONT_RE)) {
    crimsonBases.add(match[1]);
  }
  const crimsonMap = new Map();
  for (const base of [...crimsonBases].sort()) {
    const subName = `${base}-Sub.woff2`;
    const subPath = path.join(fontsDir, subName);
    const subHash = await hashFileIfExists(subPath);
    if (subHash) {
      crimsonMap.set(base, { filename: subName, hash: subHash });
      if (hasDist) {
        const distFontsDir = path.join(root, "dist/assets/fonts");
        await fs.mkdir(distFontsDir, { recursive: true });
        await fs.copyFile(subPath, path.join(distFontsDir, subName));
      }
      continue;
    }
    const fullName = `${base}.woff2`;
    const fullHash = await hashFileIfExists(path.join(fontsDir, fullName));
    if (fullHash) {
      crimsonMap.set(base, { filename: fullName, hash: fullHash });
    }
  }

  const brandItalicName = "CrimsonPro-BrandItalic-Sub.woff2";
  const brandItalicPath = path.join(fontsDir, brandItalicName);
  const brandItalicHash = await hashFileIfExists(brandItalicPath);
  if (brandItalicHash) {
    if (hasDist) {
      const distFontsDir = path.join(root, "dist/assets/fonts");
      await fs.mkdir(distFontsDir, { recursive: true });
      await fs.copyFile(brandItalicPath, path.join(distFontsDir, brandItalicName));
    }
    const configSource = await fs.readFile(
      path.join(root, "src/config.ts"),
      "utf-8",
    );
    const brandMatch = configSource.match(
      /navbarTitle:\s*\{[\s\S]*?text:\s*"([^"]+)"/,
    );
    const brandText = brandMatch ? brandMatch[1] : "Dionys";
    const brandRange = [...new Set([...brandText].map((ch) => ch.codePointAt(0)))]
      .filter((cp) => typeof cp === "number")
      .sort((a, b) => a - b)
      .map((cp) => `U+${cp.toString(16).toUpperCase()}`)
      .join(", ");
    const brandFace =
      `/* 品牌斜体字标静态子集（由 scripts/subset-ui-font.py 从可变字体实例化 wght=700）。 */\n` +
      `@font-face {\n` +
      `  font-family: "Crimson Pro";\n` +
      `  src: url("/assets/fonts/${brandItalicName}?v=${brandItalicHash}") format("woff2");\n` +
      `  font-weight: 700 900;\n` +
      `  font-style: italic;\n` +
      `  font-display: swap;\n` +
      `  unicode-range: ${brandRange};\n` +
      `}\n`;
    combined = combined.replace(
      /(@font-face\s*\{\s*font-family:\s*"Crimson Pro";\s*src:\s*url\("\/assets\/fonts\/CrimsonPro-Italic\.woff2(?:\?v=[a-f0-9]+)?"\)[\s\S]*?)font-weight:\s*200 900;/,
      `${brandFace}\n$1font-weight: 200 600;`,
    );
    crimsonMap.set("CrimsonPro-BrandItalic", {
      filename: brandItalicName,
      hash: brandItalicHash,
    });
  }

  combined = combined.replace(CRIMSON_FONT_RE, (full, base) => {
    const entry = crimsonMap.get(base);
    return entry ? `/assets/fonts/${entry.filename}?v=${entry.hash}` : full;
  });

  await fs.writeFile(outFile, combined, "utf-8");
  if (hasDist) {
    await fs.mkdir(path.dirname(distCssOutFile), { recursive: true });
    await fs.writeFile(distCssOutFile, combined, "utf-8");
  }
  const faceCount = (combined.match(/@font-face/g) || []).length;
  const hashSummary = [
    ...[...hashMap.entries()].map(
      ([name, hash]) =>
        `${name.replace(/^ZhuqueFangsong-Regular-|\.woff2$/g, "")}=${hash}`,
    ),
    ...[...crimsonMap.entries()].map(
      ([base, entry]) =>
        `${base.replace(/^CrimsonPro-/, "CP-")}${entry.filename.endsWith("-Sub.woff2") ? "-Sub" : ""}=${entry.hash}`,
    ),
  ].join(", ");
  console.log(
    `copy-font-css: wrote ${outFile} (${combined.length} bytes, ${faceCount} @font-face, ${hashSummary})`,
  );
}

await main();
