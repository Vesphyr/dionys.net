// Post-build: inject Google Image Sitemap (<image:image>) entries into
// dist/sitemap-0.xml for album covers, album galleries, and post content images.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";

const IMAGE_NS = 'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"';
const VIDEO_EXT_RE = /\.(mp4|webm|mov)$/i;
const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|avif|svg|bmp|tiff?)$/i;
const MAX_IMAGES_PER_URL = 1000;

function escapeXml(raw) {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function decodeXml(raw) {
  return String(raw)
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

function toAbsoluteUrl(src, siteUrl) {
  if (!src || /^data:/i.test(src)) return null;
  try {
    return new URL(src, siteUrl).toString();
  } catch {
    return null;
  }
}

function pushUniqueImage(list, seen, loc, title) {
  if (!loc || seen.has(loc) || list.length >= MAX_IMAGES_PER_URL) return;
  seen.add(loc);
  list.push({ loc, title: title ? String(title).trim() : "" });
}

export function collectRouteImages(rootDir, distDir, siteUrl) {
  const routeImages = new Map();
  const albumsIndexImages = [];
  const albumsIndexSeen = new Set();

  const albumsRoot = path.join(rootDir, "public/images/albums");
  if (fs.existsSync(albumsRoot)) {
    for (const entry of fs
      .readdirSync(albumsRoot, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const folderPath = path.join(albumsRoot, entry.name);
      const infoPath = path.join(folderPath, "info.json");
      if (!fs.existsSync(infoPath)) continue;

      let info;
      try {
        info = JSON.parse(fs.readFileSync(infoPath, "utf8"));
      } catch {
        continue;
      }
      if (info.hidden) continue;

      const albumTitle = info.title || entry.name;
      const list = [];
      const seen = new Set();

      if (info.cover && !VIDEO_EXT_RE.test(info.cover)) {
        const coverUrl = toAbsoluteUrl(info.cover, siteUrl);
        pushUniqueImage(albumsIndexImages, albumsIndexSeen, coverUrl, albumTitle);
      } else if (
        info.mode !== "external" &&
        fs.existsSync(path.join(folderPath, "cover.jpg"))
      ) {
        const coverUrl = toAbsoluteUrl(
          `/images/albums/${entry.name}/cover.jpg`,
          siteUrl,
        );
        pushUniqueImage(albumsIndexImages, albumsIndexSeen, coverUrl, albumTitle);
      }

      if (info.mode === "external") {
        for (const photo of info.photos || []) {
          if (!photo?.src || VIDEO_EXT_RE.test(photo.src)) continue;
          const loc = toAbsoluteUrl(photo.src, siteUrl);
          pushUniqueImage(
            list,
            seen,
            loc,
            photo.title || photo.alt || albumTitle,
          );
        }
      } else {
        for (const file of fs.readdirSync(folderPath).sort()) {
          if (file === "cover.jpg" || !IMAGE_EXT_RE.test(file)) continue;
          const loc = toAbsoluteUrl(
            `/images/albums/${entry.name}/${file}`,
            siteUrl,
          );
          pushUniqueImage(list, seen, loc, path.basename(file, path.extname(file)));
        }
      }

      if (list.length > 0) {
        routeImages.set(`/albums/${entry.name}/`, list);
      }
    }
  }

  if (albumsIndexImages.length > 0) {
    routeImages.set("/albums/", albumsIndexImages);
  }

  const postsDistDir = path.join(distDir, "posts");
  if (fs.existsSync(postsDistDir)) {
    const walkPostDirs = (dir, relSegments) => {
      const entries = fs
        .readdirSync(dir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const nextSegments = [...relSegments, entry.name];
        const nextDir = path.join(dir, entry.name);
        const htmlPath = path.join(nextDir, "index.html");
        if (fs.existsSync(htmlPath)) {
          const root = parse(fs.readFileSync(htmlPath, "utf8"));
          const pageTitle = root.querySelector("h1")?.text?.trim() || entry.name;
          const list = [];
          const seen = new Set();

          for (const img of root.querySelectorAll(".custom-md img")) {
            const rawSrc =
              img.getAttribute("data-src") || img.getAttribute("src") || "";
            if (!rawSrc || VIDEO_EXT_RE.test(rawSrc)) continue;
            const loc = toAbsoluteUrl(rawSrc, siteUrl);
            const title =
              img.getAttribute("alt") || img.getAttribute("title") || pageTitle;
            pushUniqueImage(list, seen, loc, title);
          }

          if (list.length > 0) {
            routeImages.set(`/posts/${nextSegments.join("/")}/`, list);
          }
        }
        walkPostDirs(nextDir, nextSegments);
      }
    };
    walkPostDirs(postsDistDir, []);
  }

  return routeImages;
}

export function injectImagesIntoSitemap(xml, routeImagesMap) {
  let out = xml;
  if (!out.includes("xmlns:image=")) {
    out = out.replace(/<urlset\b/, `<urlset ${IMAGE_NS}`);
  }

  let enhancedRoutes = 0;
  let totalImages = 0;

  out = out.replace(/<url>([\s\S]*?)<\/url>/g, (full, body) => {
    const locMatch = body.match(/<loc>([\s\S]*?)<\/loc>/);
    if (!locMatch) return full;
    const rawLoc = decodeXml(locMatch[1].trim());

    let pathname = rawLoc;
    try {
      pathname = new URL(rawLoc).pathname;
    } catch {}

    const images = routeImagesMap.get(pathname) || routeImagesMap.get(rawLoc);
    if (!images || images.length === 0) return full;

    const seen = new Set();
    const tags = [];
    for (const img of images) {
      if (!img?.loc || VIDEO_EXT_RE.test(img.loc) || seen.has(img.loc)) continue;
      if (tags.length >= MAX_IMAGES_PER_URL) break;
      seen.add(img.loc);
      const titleTag = img.title
        ? `<image:title>${escapeXml(img.title)}</image:title>`
        : "";
      tags.push(
        `<image:image><image:loc>${escapeXml(img.loc)}</image:loc>${titleTag}</image:image>`,
      );
    }

    if (tags.length === 0) return full;
    enhancedRoutes += 1;
    totalImages += tags.length;
    return `<url>${body}${tags.join("")}</url>`;
  });

  return { xml: out, enhancedRoutes, totalImages };
}

function runCli() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(__dirname, "..");
  const distDir = path.join(rootDir, "dist");
  const sitemapPath = path.join(distDir, "sitemap-0.xml");

  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`enhance-sitemap: missing sitemap file: ${sitemapPath}`);
  }

  const rawXml = fs.readFileSync(sitemapPath, "utf8");
  const firstLoc = rawXml.match(/<loc>([\s\S]*?)<\/loc>/)?.[1];
  const siteUrl = firstLoc
    ? new URL(decodeXml(firstLoc.trim())).origin + "/"
    : "https://dionys.net/";

  const routeImages = collectRouteImages(rootDir, distDir, siteUrl);
  const { xml, enhancedRoutes, totalImages } = injectImagesIntoSitemap(
    rawXml,
    routeImages,
  );
  fs.writeFileSync(sitemapPath, xml, "utf8");
  console.log(
    `enhance-sitemap: enhanced ${enhancedRoutes} routes with ${totalImages} <image:image> entries`,
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
