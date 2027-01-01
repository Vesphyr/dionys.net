import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, "..");
const OUTPUT_DIR = path.join(ROOT, "public", "og");
const MANIFEST_PATH = path.join(ROOT, ".cache", "og-images-manifest.json");
const FONTCONFIG_PATH = path.join(ROOT, ".cache", "og-fonts.conf");
const FONT_CACHE_DIR = path.join(ROOT, ".cache", "fc-cache");
const FONTS_DIR = path.join(ROOT, "fonts");
const POSTS_DIR = path.join(ROOT, "src", "content", "posts");
const ALBUMS_DIR = path.join(ROOT, "public", "images", "albums");
const ABOUT_AVATAR = path.join(ROOT, "public", "images", "about", "avatar-004.webp");

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_FONT_FAMILY = "Zhuque Fangsong (technical preview)";
const CONFIG_VERSION = 1;
const CONFIG_SIG = JSON.stringify({
  CONFIG_VERSION,
  OG_WIDTH,
  OG_HEIGHT,
  OG_FONT_FAMILY,
});

const FORCE = process.argv.includes("--force");
const VIDEO_EXT_RE = /\.(mp4|webm|mov)$/i;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;

let cachedSharpPromise = null;

export async function getSharp() {
  if (!cachedSharpPromise) {
    cachedSharpPromise = (async () => {
      await fsp.mkdir(FONT_CACHE_DIR, { recursive: true });
      const fontConf = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <dir>${escapeXml(FONTS_DIR)}</dir>
  <cachedir>${escapeXml(FONT_CACHE_DIR)}</cachedir>
  <config></config>
</fontconfig>
`;
      await fsp.writeFile(FONTCONFIG_PATH, fontConf, "utf8");
      process.env.FONTCONFIG_FILE = FONTCONFIG_PATH;
      const mod = await import("sharp");
      return mod.default;
    })();
  }
  return cachedSharpPromise;
}

export function escapeXml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeOgKey(rawKey) {
  return String(rawKey || "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\//g, "--")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function charDisplayUnits(ch) {
  const code = ch.charCodeAt(0);
  if (code > 127) {
    if ("，。、；：！？）》」】』".includes(ch)) return 0.72;
    if ("（《「【『".includes(ch)) return 0.72;
    if (ch === "·") return 0.45;
    return 1.0;
  }
  if (ch === " ") return 0.3;
  if (/[A-Z0-9]/.test(ch)) return 0.56;
  if (/[iljtfr.,:;!|]/.test(ch)) return 0.32;
  if (/[mwMW]/.test(ch)) return 0.74;
  return 0.48;
}

function measureUnits(text) {
  let total = 0;
  for (const ch of text) total += charDisplayUnits(ch);
  return total;
}

export function wrapTextLines(rawText, maxUnits, maxLines) {
  const cleaned = String(rawText ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || maxLines <= 0) return [];

  const chars = Array.from(cleaned);
  const lines = [];
  let line = "";
  let lineUnits = 0;
  let lastBreakIdx = -1;
  let idx = 0;

  while (idx < chars.length) {
    const ch = chars[idx];
    const units = charDisplayUnits(ch);

    if (lineUnits + units > maxUnits && line.length > 0) {
      if (lastBreakIdx > 0 && lastBreakIdx >= Math.floor(line.length * 0.45)) {
        const before = line.slice(0, lastBreakIdx).trimEnd();
        const after = line.slice(lastBreakIdx).trimStart();
        lines.push(before);
        line = after;
        lineUnits = measureUnits(line);
      } else {
        lines.push(line.trimEnd());
        line = "";
        lineUnits = 0;
      }
      lastBreakIdx = -1;

      if (lines.length === maxLines - 1) {
        const remaining = (line + chars.slice(idx).join("")).trim();
        if (measureUnits(remaining) <= maxUnits) {
          if (remaining) lines.push(remaining);
          return lines;
        }
        let truncated = "";
        let tUnits = 0;
        const limit = maxUnits - 1.0;
        for (const rc of Array.from(remaining)) {
          const ru = charDisplayUnits(rc);
          if (tUnits + ru > limit) break;
          truncated += rc;
          tUnits += ru;
        }
        lines.push(`${truncated.trimEnd()}…`);
        return lines;
      }

      if (ch === " ") {
        idx += 1;
        continue;
      }
    }

    line += ch;
    lineUnits += units;
    if (ch === " " || "，。、；：！？—-·/".includes(ch)) {
      lastBreakIdx = line.length;
    }
    idx += 1;
  }

  if (line.trim()) {
    lines.push(line.trim());
  }
  return lines.slice(0, maxLines);
}

function buildProunArtworkSvg() {
  return `
  <g transform="translate(895 315)">
    <line x1="-185" y1="0" x2="195" y2="0" stroke="#efe5d0" stroke-opacity="0.22" stroke-width="1"/>
    <line x1="0" y1="-220" x2="0" y2="220" stroke="#efe5d0" stroke-opacity="0.22" stroke-width="1"/>
    <line x1="-165" y1="150" x2="175" y2="-165" stroke="#6c7684" stroke-opacity="0.55" stroke-width="2"/>
    <circle cx="0" cy="-10" r="158" fill="none" stroke="#efe5d0" stroke-opacity="0.26" stroke-width="1.5"/>
    <circle cx="0" cy="-10" r="118" fill="#181515" stroke="#efe5d0" stroke-opacity="0.45" stroke-width="1.2"/>
    <circle cx="24" cy="-36" r="58" fill="#b82518" fill-opacity="0.94"/>
    <rect x="-126" y="-44" width="196" height="22" transform="rotate(-24 -28 -33)" fill="#efe5d0"/>
    <rect x="-92" y="18" width="164" height="10" transform="rotate(-24 -10 23)" fill="#6c7684"/>
    <rect x="64" y="-128" width="14" height="214" fill="#141212" stroke="#efe5d0" stroke-opacity="0.52" stroke-width="1.2"/>
    <polygon points="-148,118 -34,118 -91,20" fill="none" stroke="#e83625" stroke-width="2"/>
    <rect x="-148" y="128" width="44" height="6" fill="#e83625"/>
    <rect x="-96" y="128" width="148" height="6" fill="#efe5d0" fill-opacity="0.72"/>
    <circle cx="-116" cy="-116" r="8" fill="#efe5d0"/>
    <path d="M-162 -170 H-144 M-162 -170 V-152" stroke="#e83625" stroke-width="2.5" fill="none"/>
    <path d="M168 172 H150 M168 172 V154" stroke="#efe5d0" stroke-opacity="0.6" stroke-width="1.5" fill="none"/>
  </g>`;
}

function buildArchiveArtworkSvg() {
  return `
  <g transform="translate(895 315)">
    <line x1="-180" y1="-150" x2="180" y2="-150" stroke="#efe5d0" stroke-opacity="0.2" stroke-width="1"/>
    <line x1="-180" y1="150" x2="180" y2="150" stroke="#efe5d0" stroke-opacity="0.2" stroke-width="1"/>
    <rect x="-140" y="-130" width="280" height="44" fill="#181515" stroke="#efe5d0" stroke-opacity="0.45" stroke-width="1.2"/>
    <rect x="-140" y="-130" width="12" height="44" fill="#e83625"/>
    <rect x="-112" y="-114" width="136" height="12" fill="#efe5d0" fill-opacity="0.82"/>
    <rect x="-112" y="-66" width="252" height="44" fill="#181515" stroke="#efe5d0" stroke-opacity="0.34" stroke-width="1.2"/>
    <rect x="-112" y="-66" width="12" height="44" fill="#6c7684"/>
    <rect x="-84" y="-50" width="110" height="12" fill="#efe5d0" fill-opacity="0.66"/>
    <rect x="-140" y="-2" width="280" height="44" fill="#b82518" fill-opacity="0.92"/>
    <rect x="-112" y="14" width="168" height="12" fill="#efe5d0"/>
    <rect x="-88" y="62" width="228" height="44" fill="#181515" stroke="#efe5d0" stroke-opacity="0.34" stroke-width="1.2"/>
    <rect x="-88" y="62" width="12" height="44" fill="#efe5d0" fill-opacity="0.7"/>
    <rect x="-60" y="78" width="96" height="12" fill="#efe5d0" fill-opacity="0.55"/>
    <line x1="-156" y1="-150" x2="-156" y2="150" stroke="#e83625" stroke-width="2"/>
    <circle cx="-156" cy="20" r="6" fill="#efe5d0"/>
    <rect x="-140" y="126" width="60" height="4" fill="#e83625"/>
    <rect x="-72" y="126" width="180" height="4" fill="#6c7684"/>
  </g>`;
}

export function buildOgSvg({
  badge,
  meta,
  title,
  description,
  footnote,
  artworkMode = "proun",
  frame = null,
  plateLabel = "",
}) {
  const titleUnits = measureUnits(title || "");
  const titleFontSize = titleUnits <= 10 ? 58 : titleUnits <= 18 ? 50 : 44;
  const maxTitleUnits = titleFontSize >= 58 ? 9.6 : titleFontSize >= 50 ? 11.2 : 12.6;
  const rawTitle = String(title || "").replace(/\s+/g, " ").trim();
  const colonIdx = rawTitle.indexOf("：");
  let titleLines;
  if (colonIdx > 0 && colonIdx < rawTitle.length - 1) {
    const firstPart = rawTitle.slice(0, colonIdx + 1).trim();
    const secondPart = rawTitle.slice(colonIdx + 1).trim();
    if (
      measureUnits(firstPart) <= maxTitleUnits &&
      measureUnits(secondPart) <= maxTitleUnits
    ) {
      titleLines = [firstPart, secondPart];
    } else {
      titleLines = wrapTextLines(rawTitle, maxTitleUnits, 2);
    }
  } else {
    titleLines = wrapTextLines(rawTitle, maxTitleUnits, 2);
  }
  const titleLineHeight = Math.round(titleFontSize * 1.24);
  const hasPhoto = artworkMode === "photo" || artworkMode === "collage";
  const leftColumnWidth = hasPhoto ? 548 : 600;

  const titleStartY = titleLines.length === 1 ? 268 : 236;
  const titleTop = titleStartY - Math.round(titleFontSize * 0.86);
  const titleBlockHeight = titleLines.length * titleLineHeight - 10;

  const descMaxUnits = hasPhoto ? 22.0 : 23.5;
  const descLines = wrapTextLines(description || "", descMaxUnits, 3);
  const descStartY = titleTop + titleBlockHeight + 54;
  const descLineHeight = 36;

  const badgeText = escapeXml(badge || "DIONYS");
  const badgeWidth = Math.max(84, Math.round(measureUnits(badge || "DIONYS") * 21 + 36));
  const metaX = 76 + badgeWidth + 20;

  const gridLines = [];
  for (let x = 76; x < OG_WIDTH; x += 140) {
    gridLines.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${OG_HEIGHT}" stroke="#efe5d0" stroke-opacity="0.055" stroke-width="1"/>`,
    );
  }
  for (let y = 78; y < OG_HEIGHT; y += 118) {
    gridLines.push(
      `<line x1="0" y1="${y}" x2="${OG_WIDTH}" y2="${y}" stroke="#efe5d0" stroke-opacity="0.055" stroke-width="1"/>`,
    );
  }

  let rightStageSvg = "";
  if (artworkMode === "proun") {
    rightStageSvg = buildProunArtworkSvg();
  } else if (artworkMode === "archive") {
    rightStageSvg = buildArchiveArtworkSvg();
  } else if (frame) {
    const { x, y, width, height } = frame;
    const labelY = y + height + 28;
    rightStageSvg = `
    <rect x="${x - 1}" y="${y - 1}" width="${width + 2}" height="${height + 2}" fill="#141212" stroke="#efe5d0" stroke-opacity="0.46" stroke-width="1"/>
    <path d="M${x - 1} ${y + 34} V${y - 1} H${x + 34}" fill="none" stroke="#e83625" stroke-width="4.5"/>
    <path d="M${x + width - 26} ${y + height + 1} H${x + width + 1} V${y + height - 26}" fill="none" stroke="#efe5d0" stroke-opacity="0.65" stroke-width="2"/>
    ${
      plateLabel
        ? `<text x="${x}" y="${labelY}" font-family="${OG_FONT_FAMILY}" font-size="16" fill="#efe5d0" fill-opacity="0.62">${escapeXml(plateLabel)}</text>`
        : ""
    }`;
  }

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="100" y="${titleStartY + idx * titleLineHeight}" font-family="${OG_FONT_FAMILY}" font-size="${titleFontSize}" fill="#f5efe2">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="76" y="${descStartY + idx * descLineHeight}" font-family="${OG_FONT_FAMILY}" font-size="24" fill="#efe5d0" fill-opacity="0.80">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const footnoteSvg = footnote
    ? `<text x="76" y="488" font-family="${OG_FONT_FAMILY}" font-size="18" fill="#efe5d0" fill-opacity="0.60">${escapeXml(footnote)}</text>`
    : "";

  const beamLeft = hasPhoto ? 644 : 696;
  const footerLineEnd = hasPhoto ? 634 : 668;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#0f0e0e"/>
  ${gridLines.join("\n  ")}

  <!-- Constructivist diagonal structural beam -->
  <polygon points="${beamLeft - 38},630 ${beamLeft - 8},630 ${beamLeft + 74},0 ${beamLeft + 44},0" fill="#4f1713" fill-opacity="0.72"/>
  <line x1="${beamLeft + 44}" y1="0" x2="${beamLeft - 38}" y2="630" stroke="#e83625" stroke-opacity="0.34" stroke-width="1"/>

  <!-- Outer registration crop marks -->
  <g stroke="#efe5d0" stroke-opacity="0.38" stroke-width="1.5" fill="none">
    <path d="M26 54 V26 H54"/>
    <path d="M1146 26 H1174 V54"/>
    <path d="M26 576 V604 H54"/>
    <path d="M1146 604 H1174 V576"/>
  </g>

  <!-- Left editorial rail -->
  <line x1="36" y1="68" x2="36" y2="562" stroke="#efe5d0" stroke-opacity="0.16" stroke-width="1"/>
  <rect x="28" y="148" width="16" height="6" fill="#e83625"/>

  <!-- Category stamp & date meta -->
  <rect x="76" y="72" width="${badgeWidth}" height="34" fill="#b82518"/>
  <text x="${76 + Math.round(badgeWidth / 2)}" y="96" text-anchor="middle" font-family="${OG_FONT_FAMILY}" font-size="18" fill="#f5efe2">${badgeText}</text>
  ${
    meta
      ? `<text x="${metaX}" y="96" font-family="${OG_FONT_FAMILY}" font-size="19" fill="#efe5d0" fill-opacity="0.68">${escapeXml(meta)}</text>`
      : ""
  }

  <!-- Title accent rule & headline -->
  <rect x="76" y="${titleTop}" width="7" height="${Math.max(46, titleBlockHeight)}" fill="#e83625"/>
  ${titleSvg}

  <!-- Description block -->
  ${descSvg}

  <!-- Optional summary line -->
  ${footnoteSvg}

  <!-- Right visual stage -->
  ${rightStageSvg}

  <!-- Footer colophon -->
  <line x1="76" y1="518" x2="${Math.min(footerLineEnd, 76 + leftColumnWidth)}" y2="518" stroke="#efe5d0" stroke-opacity="0.24" stroke-width="1"/>
  <text x="76" y="562" font-family="${OG_FONT_FAMILY}" font-size="30" fill="#f5efe2">Dionys</text>
  <rect x="190" y="548" width="9" height="9" fill="#e83625"/>
  <text x="214" y="560" font-family="${OG_FONT_FAMILY}" font-size="20" fill="#efe5d0" fill-opacity="0.64">dionys.net</text>
</svg>`;
}

export async function renderOgCard({ svg, composites = [], outputPath }) {
  const sharp = await getSharp();
  await fsp.mkdir(path.dirname(outputPath), { recursive: true });
  const base = sharp(Buffer.from(svg), { density: 72 }).resize(OG_WIDTH, OG_HEIGHT);
  const pipeline = composites.length > 0 ? base.composite(composites) : base;
  await pipeline.png({ compressionLevel: 9 }).toFile(outputPath);
}

async function computeFileSha1(filePath) {
  const buf = await fsp.readFile(filePath);
  return crypto.createHash("sha1").update(buf).digest("hex");
}

function sha1Hex(text) {
  return crypto.createHash("sha1").update(text).digest("hex");
}

async function resolvePhotoFrame(imagePath) {
  const sharp = await getSharp();
  try {
    const meta = await sharp(imagePath).metadata();
    const swapped =
      typeof meta.orientation === "number" &&
      meta.orientation >= 5 &&
      meta.orientation <= 8;
    const width = swapped ? meta.height : meta.width;
    const height = swapped ? meta.width : meta.height;
    if (width && height && width / height >= 1.25) {
      return { x: 676, y: 136, width: 460, height: 330 };
    }
  } catch {
    // Fall through to portrait/balanced box.
  }
  return { x: 706, y: 78, width: 420, height: 470 };
}

function parseFrontmatter(content) {
  const match = content.match(FRONTMATTER_RE);
  return match?.[1] || "";
}

function parseScalar(fm, key) {
  const re = new RegExp(`^${key}:\\s*(.+)$`, "m");
  const match = fm.match(re);
  if (!match) return "";
  const raw = match[1].trim();
  if (!raw || raw === "null") return "";
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function trimRouteSlashes(value) {
  return String(value || "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/^posts\//, "");
}

async function walkMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkMarkdownFiles(fullPath)));
    } else if (/\.(md|mdx|markdown)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function resolveDiskImage(rawSrc, baseDir) {
  if (!rawSrc || /^https?:\/\//i.test(rawSrc)) return null;
  const clean = decodeURIComponent(rawSrc.split(/[?#]/, 1)[0]);
  const candidate = clean.startsWith("/")
    ? path.join(ROOT, "public", clean.slice(1))
    : path.resolve(baseDir, clean);
  return fs.existsSync(candidate) ? candidate : null;
}

async function loadPosts() {
  const files = await walkMarkdownFiles(POSTS_DIR);
  const posts = [];
  for (const filePath of files) {
    const raw = await fsp.readFile(filePath, "utf8");
    const fm = parseFrontmatter(raw);
    const draft = parseScalar(fm, "draft");
    if (draft === "true") continue;

    const relPath = path.relative(POSTS_DIR, filePath).split(path.sep).join("/");
    const defaultSlug = relPath.replace(/\.(md|mdx|markdown)$/i, "");
    const canonicalSlug =
      trimRouteSlashes(parseScalar(fm, "permalink")) ||
      trimRouteSlashes(parseScalar(fm, "alias")) ||
      defaultSlug;
    const image = parseScalar(fm, "image");
    posts.push({
      canonicalSlug,
      title: parseScalar(fm, "title") || canonicalSlug,
      description: parseScalar(fm, "description"),
      category: parseScalar(fm, "category") || "文章",
      published: parseScalar(fm, "published").slice(0, 10),
      coverPath: resolveDiskImage(image, path.dirname(filePath)),
    });
  }
  return posts.sort((a, b) => b.published.localeCompare(a.published));
}

async function loadAlbums() {
  if (!fs.existsSync(ALBUMS_DIR)) return [];
  const entries = await fsp.readdir(ALBUMS_DIR, { withFileTypes: true });
  const albums = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const infoPath = path.join(ALBUMS_DIR, entry.name, "info.json");
    if (!fs.existsSync(infoPath)) continue;
    try {
      const info = JSON.parse(await fsp.readFile(infoPath, "utf8"));
      if (info.hidden) continue;
      const photos = Array.isArray(info.photos) ? info.photos : [];
      const videos = photos.filter((p) => VIDEO_EXT_RE.test(p?.src || "")).length;
      const images = photos.length - videos;
      const mediaLabel =
        videos > 0 ? `${images} 张照片 · ${videos} 段视频` : `${images} 张照片`;
      const coverRaw =
        info.mode === "external"
          ? info.cover
          : `/images/albums/${entry.name}/cover.jpg`;
      albums.push({
        id: entry.name,
        title: info.title || entry.name,
        description: info.description || "",
        date: String(info.date || "").slice(0, 10),
        location: info.location || "",
        region: info.region || "",
        journey: info.journey || null,
        postSlug: info.postSlug || "",
        mediaLabel,
        totalMedia: photos.length,
        coverPath: resolveDiskImage(coverRaw, path.dirname(infoPath)),
      });
    } catch {
      // Skip invalid album info files.
    }
  }
  return albums.sort((a, b) => b.date.localeCompare(a.date));
}

function pickCollageCovers(albums) {
  const preferredIds = [
    "daocheng-yading",
    "dali-erhai",
    "jingdezhen-trip",
    "guangzhou-2026",
  ];
  const byId = new Map(albums.map((a) => [a.id, a]));
  const picked = [];
  for (const id of preferredIds) {
    const album = byId.get(id);
    if (album?.coverPath) picked.push(album.coverPath);
  }
  if (picked.length < 4) {
    for (const album of albums) {
      if (album.coverPath && !picked.includes(album.coverPath)) {
        picked.push(album.coverPath);
      }
      if (picked.length === 4) break;
    }
  }
  return picked.slice(0, 4);
}

async function loadManifest() {
  if (FORCE || !fs.existsSync(MANIFEST_PATH)) {
    return { configSig: CONFIG_SIG, entries: {} };
  }
  try {
    const parsed = JSON.parse(await fsp.readFile(MANIFEST_PATH, "utf8"));
    if (parsed?.configSig === CONFIG_SIG && parsed?.entries) {
      return parsed;
    }
  } catch {
    // Regenerate cleanly if manifest is corrupted.
  }
  return { configSig: CONFIG_SIG, entries: {} };
}

async function buildCardSpecs() {
  const [posts, albums] = await Promise.all([loadPosts(), loadAlbums()]);
  const totalMedia = albums.reduce((sum, a) => sum + a.totalMedia, 0);
  const categories = new Set(posts.map((p) => p.category).filter(Boolean));
  const regions = new Set(albums.map((a) => a.region).filter(Boolean));
  const specs = [];

  specs.push({
    key: "site",
    badge: "构成主义印本",
    meta: "DIONYS.NET",
    title: "Dionys",
    description: "交易笔记、角色档案与旅途相册。",
    footnote: `${posts.length} 篇文章 · ${albums.length} 组相册 · 昼夜双版切换`,
    artworkMode: "proun",
    coverPaths: [],
  });

  specs.push({
    key: "about",
    badge: "关于本站",
    meta: "DIONYS.NET",
    title: "关于 Dionys",
    description: "站名 Dionys 与头像成田真理的来历，以及构成主义双版视觉体系。",
    footnote: "Astro 静态构建 · Cloudflare Pages 托管",
    artworkMode: fs.existsSync(ABOUT_AVATAR) ? "photo" : "proun",
    coverPaths: fs.existsSync(ABOUT_AVATAR) ? [ABOUT_AVATAR] : [],
    plateLabel: "PLATE // AVATAR-004",
  });

  specs.push({
    key: "archive",
    badge: "文章归档",
    meta: `${posts.length} 篇收录`,
    title: "全部文章归档",
    description: `按时间与分类整理的全部 ${posts.length} 篇文章，涵盖交易笔记与角色档案。`,
    footnote: `${categories.size} 个分类 · 支持关键词检索与筛选`,
    artworkMode: "archive",
    coverPaths: [],
  });

  const collageCovers = pickCollageCovers(albums);
  specs.push({
    key: "albums",
    badge: "影像相册",
    meta: `${albums.length} 组 · ${regions.size} 省区`,
    title: "旅途与日常相册",
    description: `收录 ${albums.length} 组影像与足迹路线图，共 ${totalMedia} 件照片与视频。`,
    footnote: "支持路线与地区筛选 · 内含行程笔记",
    artworkMode: collageCovers.length === 4 ? "collage" : "proun",
    coverPaths: collageCovers.length === 4 ? collageCovers : [],
    plateLabel: `CONTACT SHEET // ${albums.length} ALBUMS`,
  });

  for (const post of posts) {
    const safeKey = `post-${sanitizeOgKey(post.canonicalSlug)}`;
    specs.push({
      key: safeKey,
      badge: post.category || "文章",
      meta: post.published || "DIONYS.NET",
      title: post.title,
      description: post.description || "Dionys 个人博客文章",
      footnote: "阅读全文 · dionys.net",
      artworkMode: post.coverPath ? "photo" : "proun",
      coverPaths: post.coverPath ? [post.coverPath] : [],
      plateLabel: post.published ? `POST // ${post.published}` : "",
    });
  }

  for (const album of albums) {
    const safeKey = `album-${sanitizeOgKey(album.id)}`;
    const badge = album.region ? `相册 · ${album.region}` : "相册";
    const metaParts = [album.date, album.location].filter(Boolean);
    const footnoteParts = [album.mediaLabel];
    if (album.journey) {
      footnoteParts.unshift(
        `${album.journey.title} · 第 ${String(album.journey.order).padStart(2, "0")} 站`,
      );
    } else if (album.postSlug) {
      footnoteParts.push("含对应文章");
    }
    specs.push({
      key: safeKey,
      badge,
      meta: metaParts.join(" · "),
      title: album.title,
      description: album.description || `${album.location || ""}影像记录`,
      footnote: footnoteParts.join(" · "),
      artworkMode: album.coverPath ? "photo" : "proun",
      coverPaths: album.coverPath ? [album.coverPath] : [],
      plateLabel: album.date ? `ALBUM // ${album.date}` : "",
    });
  }

  return specs;
}

async function prepareComposites(spec, frame) {
  const sharp = await getSharp();
  if (spec.artworkMode === "photo" && spec.coverPaths[0] && frame) {
    const buf = await sharp(spec.coverPaths[0])
      .rotate()
      .resize(frame.width, frame.height, {
        fit: "cover",
        position: "centre",
      })
      .jpeg({ quality: 88 })
      .toBuffer();
    return [{ input: buf, left: frame.x, top: frame.y }];
  }

  if (spec.artworkMode === "collage" && spec.coverPaths.length === 4 && frame) {
    const gap = 10;
    const cellW = Math.floor((frame.width - gap) / 2);
    const cellH = Math.floor((frame.height - gap) / 2);
    const positions = [
      { left: frame.x, top: frame.y },
      { left: frame.x + cellW + gap, top: frame.y },
      { left: frame.x, top: frame.y + cellH + gap },
      { left: frame.x + cellW + gap, top: frame.y + cellH + gap },
    ];
    const composites = [];
    for (let i = 0; i < 4; i++) {
      const buf = await sharp(spec.coverPaths[i])
        .rotate()
        .resize(cellW, cellH, {
          fit: "cover",
          position: "centre",
        })
        .jpeg({ quality: 86 })
        .toBuffer();
      composites.push({ input: buf, ...positions[i] });
    }
    return composites;
  }

  return [];
}

async function main() {
  await fsp.mkdir(OUTPUT_DIR, { recursive: true });
  const manifest = await loadManifest();
  const nextEntries = {};
  const specs = await buildCardSpecs();
  const expectedFiles = new Set();

  let generated = 0;
  let cached = 0;

  for (const spec of specs) {
    const filename = `${spec.key}.png`;
    expectedFiles.add(filename);
    const outputPath = path.join(OUTPUT_DIR, filename);

    let frame = null;
    if (spec.artworkMode === "photo" && spec.coverPaths[0]) {
      frame = await resolvePhotoFrame(spec.coverPaths[0]);
    } else if (spec.artworkMode === "collage") {
      frame = { x: 676, y: 130, width: 460, height: 344 };
    }

    const svg = buildOgSvg({
      badge: spec.badge,
      meta: spec.meta,
      title: spec.title,
      description: spec.description,
      footnote: spec.footnote,
      artworkMode: spec.artworkMode,
      frame,
      plateLabel: spec.plateLabel,
    });

    const coverHashes = await Promise.all(
      spec.coverPaths.map((p) => computeFileSha1(p)),
    );
    const entryHash = sha1Hex(JSON.stringify({ svg, coverHashes }));
    const prev = manifest.entries[filename];

    if (
      !FORCE &&
      prev?.hash === entryHash &&
      fs.existsSync(outputPath)
    ) {
      nextEntries[filename] = prev;
      cached += 1;
      continue;
    }

    const composites = await prepareComposites(spec, frame);
    await renderOgCard({ svg, composites, outputPath });
    nextEntries[filename] = {
      hash: entryHash,
      width: OG_WIDTH,
      height: OG_HEIGHT,
    };
    generated += 1;
  }

  // Clean up orphaned PNGs from removed posts or albums
  for (const entry of await fsp.readdir(OUTPUT_DIR)) {
    if (entry.endsWith(".png") && !expectedFiles.has(entry)) {
      await fsp.unlink(path.join(OUTPUT_DIR, entry));
    }
  }

  await fsp.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await fsp.writeFile(
    MANIFEST_PATH,
    JSON.stringify({ configSig: CONFIG_SIG, entries: nextEntries }, null, 2),
    "utf8",
  );

  console.log(
    `[generate-og-images] ${specs.length} cards ready (${generated} generated, ${cached} cached).`,
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error("[generate-og-images] Failed:", err);
    process.exit(1);
  });
}
