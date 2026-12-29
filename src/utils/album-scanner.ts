import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import sharp from "sharp";
import type { AlbumGroup, AlbumJourney, Photo } from "../types/album";

const ALBUMS_DIR = path.join(process.cwd(), "public/images/albums");
const COVER_FILE_NAME = "cover.jpg";
const thumbHashCache = new Map<string, string>();

function getThumbHash(diskPath: string): string {
  const cached = thumbHashCache.get(diskPath);
  if (cached !== undefined) return cached;
  const hash = crypto
    .createHash("sha1")
    .update(fs.readFileSync(diskPath))
    .digest("hex")
    .slice(0, 8);
  thumbHashCache.set(diskPath, hash);
  return hash;
}

async function readOrientedImageSize(
  diskPath: string,
): Promise<{ width?: number; height?: number }> {
  try {
    const meta = await sharp(diskPath).metadata();
    if (!meta.width || !meta.height) return {};
    const swapped =
      typeof meta.orientation === "number" &&
      meta.orientation >= 5 &&
      meta.orientation <= 8;
    return swapped
      ? { width: meta.height, height: meta.width }
      : { width: meta.width, height: meta.height };
  } catch {
    return {};
  }
}

function resolvePublicDiskPath(publicSrc: string): string | undefined {
  if (!publicSrc.startsWith("/")) return undefined;
  const cleanPath = decodeURIComponent(publicSrc.split(/[?#]/, 1)[0]);
  const diskPath = path.join(process.cwd(), "public", cleanPath.slice(1));
  return fs.existsSync(diskPath) ? diskPath : undefined;
}

function resolveThumbVariant(
  publicSrc: string,
  suffix: string,
): string | undefined {
  if (!publicSrc.startsWith("/assets/posts/")) return undefined;
  const cleanPath = decodeURIComponent(publicSrc.split(/[?#]/, 1)[0]);
  if (cleanPath.endsWith(".thumb.webp")) return undefined;
  if (!/\.(jpe?g|webp)$/i.test(cleanPath)) return undefined;
  const thumbPublicPath = cleanPath.replace(/\.(jpe?g|webp)$/i, suffix);
  const thumbDiskPath = path.join(
    process.cwd(),
    "public",
    thumbPublicPath.slice(1),
  );
  if (!fs.existsSync(thumbDiskPath)) return undefined;
  return `${thumbPublicPath}?v=${getThumbHash(thumbDiskPath)}`;
}

function resolveThumbPath(publicSrc: string): string | undefined {
  return resolveThumbVariant(publicSrc, ".thumb.webp");
}
const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".avif",
  ".bmp",
  ".tiff",
  ".tif",
]);

interface ExternalPhotoInfo {
  id?: string;
  src?: string;
  thumbnail?: string;
  alt?: string;
  title?: string;
  description?: string;
  tags?: string[];
  date?: string;
  location?: string;
  width?: number;
  height?: number;
}

interface AlbumInfo {
  mode?: "external";
  hidden?: boolean;
  title?: string;
  description?: string;
  date?: string;
  location?: string;
  tags?: string[];
  layout?: AlbumGroup["layout"];
  columns?: number;
  cover?: string;
  postSlug?: string;
  postAnchor?: string;
  region?: string;
  coords?: [number, number];
  journey?: AlbumJourney;
  notes?: string[];
  photos?: ExternalPhotoInfo[];
}

function parseCoords(raw: unknown): [number, number] | undefined {
  if (!Array.isArray(raw) || raw.length !== 2) return undefined;
  const lon = Number(raw[0]);
  const lat = Number(raw[1]);
  if (
    !Number.isFinite(lon) ||
    !Number.isFinite(lat) ||
    lon < -180 ||
    lon > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    return undefined;
  }
  return [lon, lat];
}

function parseJourney(raw: unknown): AlbumJourney | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const candidate = raw as Partial<AlbumJourney>;
  const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
  const title =
    typeof candidate.title === "string" ? candidate.title.trim() : "";
  const order = Number(candidate.order);
  if (!id || !title || !Number.isFinite(order) || order <= 0) return undefined;
  const shortLabel =
    typeof candidate.shortLabel === "string" && candidate.shortLabel.trim()
      ? candidate.shortLabel.trim()
      : undefined;
  return { id, title, order, shortLabel };
}

export async function scanAlbums(): Promise<AlbumGroup[]> {
  if (!fs.existsSync(ALBUMS_DIR)) {
    return [];
  }

  const albumFolders = fs
    .readdirSync(ALBUMS_DIR, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory())
    .map((dirent) => dirent.name);

  const albums = await Promise.all(
    albumFolders.map((folderName) =>
      processAlbumFolder(path.join(ALBUMS_DIR, folderName), folderName),
    ),
  );

  return albums
    .filter((album): album is AlbumGroup => album !== null)
    .sort((left, right) => right.date.localeCompare(left.date));
}

async function processAlbumFolder(
  folderPath: string,
  folderName: string,
): Promise<AlbumGroup | null> {
  const infoPath = path.join(folderPath, "info.json");

  if (!fs.existsSync(infoPath)) {
    console.warn(`Album ${folderName} is missing info.json`);
    return null;
  }

  const info = readAlbumInfo(infoPath, folderName);
  if (!info || info.hidden) {
    return null;
  }

  const albumAssets =
    info.mode === "external"
      ? await resolveExternalAlbum(info, folderName)
      : await resolveLocalAlbum(folderPath, folderName);

  if (!albumAssets) {
    return null;
  }

  const postSlug =
    typeof info.postSlug === "string" && info.postSlug.trim()
      ? info.postSlug.trim()
      : undefined;
  const postAnchor =
    typeof info.postAnchor === "string" && info.postAnchor.trim()
      ? info.postAnchor.trim()
      : undefined;
  const region =
    typeof info.region === "string" && info.region.trim()
      ? info.region.trim()
      : undefined;
  const notes = Array.isArray(info.notes)
    ? info.notes
        .map((line) => (typeof line === "string" ? line.trim() : ""))
        .filter((line) => line.length > 0)
    : undefined;

  return {
    id: folderName,
    title: info.title || folderName,
    description: info.description || "",
    cover: albumAssets.cover,
    coverThumb: resolveThumbPath(albumAssets.cover),
    coverThumbAvif: resolveThumbVariant(albumAssets.cover, ".thumb.avif"),
    coverThumbSmAvif: resolveThumbVariant(albumAssets.cover, ".thumb-640.avif"),
    coverThumbXsAvif: resolveThumbVariant(albumAssets.cover, ".thumb-480.avif"),
    date:
      info.date ||
      new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split("T")[0],
    location: info.location || "",
    tags: Array.isArray(info.tags) ? info.tags : [],
    layout: info.layout || "grid",
    columns: info.columns || 3,
    postSlug,
    postAnchor,
    region,
    coords: parseCoords(info.coords),
    journey: parseJourney(info.journey),
    notes: notes && notes.length > 0 ? notes : undefined,
    photos: albumAssets.photos,
  };
}

function readAlbumInfo(infoPath: string, folderName: string): AlbumInfo | null {
  try {
    return JSON.parse(fs.readFileSync(infoPath, "utf-8")) as AlbumInfo;
  } catch (error) {
    console.error(`Album ${folderName} has invalid info.json`, error);
    return null;
  }
}

async function resolveExternalAlbum(
  info: AlbumInfo,
  folderName: string,
): Promise<{ cover: string; photos: Photo[] } | null> {
  if (!info.cover) {
    console.warn(`Album ${folderName} is missing the external cover field`);
    return null;
  }

  return {
    cover: info.cover,
    photos: await processExternalPhotos(info.photos || [], folderName),
  };
}

async function resolveLocalAlbum(
  folderPath: string,
  folderName: string,
): Promise<{ cover: string; photos: Photo[] } | null> {
  const coverPath = path.join(folderPath, COVER_FILE_NAME);

  if (!fs.existsSync(coverPath)) {
    console.warn(`Album ${folderName} is missing ${COVER_FILE_NAME}`);
    return null;
  }

  return {
    cover: `/images/albums/${folderName}/${COVER_FILE_NAME}`,
    photos: await scanPhotos(folderPath, folderName),
  };
}

async function scanPhotos(
  folderPath: string,
  albumId: string,
): Promise<Photo[]> {
  const files = fs
    .readdirSync(folderPath)
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext) && file !== COVER_FILE_NAME;
    })
    .sort((a, b) => a.localeCompare(b));

  return Promise.all(
    files.map(async (file, index) => {
      const filePath = path.join(folderPath, file);
      const stats = fs.statSync(filePath);
      const { baseName, tags } = parseFileName(file);
      const { width, height } = await readOrientedImageSize(filePath);

      return {
        id: `${albumId}-photo-${index}`,
        src: `/images/albums/${albumId}/${file}`,
        alt: baseName,
        title: baseName,
        tags,
        // Album dates follow the site's +8 (Asia/Shanghai) convention instead
        // of the UTC day, which can otherwise be a day behind local time.
        date: new Date(stats.mtime.getTime() + 8 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
        width,
        height,
      };
    }),
  );
}

async function processExternalPhotos(
  externalPhotos: ExternalPhotoInfo[],
  albumId: string,
): Promise<Photo[]> {
  const results = await Promise.all(
    externalPhotos.map(async (photo, index): Promise<Photo | null> => {
      if (!photo.src) {
        console.warn(
          `Album ${albumId} photo ${index + 1} is missing the src field`,
        );
        return null;
      }

      let width = photo.width;
      let height = photo.height;
      if ((!width || !height) && !/\.(mp4|webm|mov)$/i.test(photo.src)) {
        const diskPath = resolvePublicDiskPath(photo.src);
        if (diskPath) {
          const dims = await readOrientedImageSize(diskPath);
          width = width ?? dims.width;
          height = height ?? dims.height;
        }
      }

      return {
        id: photo.id || `${albumId}-external-photo-${index}`,
        src: photo.src,
        thumbnail: photo.thumbnail || resolveThumbPath(photo.src),
        thumbnailAvif: resolveThumbVariant(photo.src, ".thumb.avif"),
        thumbnailSmAvif: resolveThumbVariant(photo.src, ".thumb-640.avif"),
        thumbnailXsAvif: resolveThumbVariant(photo.src, ".thumb-480.avif"),
        alt: photo.alt || photo.title || `Photo ${index + 1}`,
        title: photo.title,
        description: photo.description,
        tags: Array.isArray(photo.tags) ? photo.tags : [],
        date:
          photo.date ||
          new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split("T")[0],
        location: photo.location,
        width,
        height,
      };
    }),
  );
  return results.filter((photo): photo is Photo => photo !== null);
}

function parseFileName(fileName: string): { baseName: string; tags: string[] } {
  const parts = path.basename(fileName, path.extname(fileName)).split("_");

  // Only treat the name as "title_tag1_tag2" when there are at least two
  // underscores; a single underscore (IMG_2024.jpg) stays a plain filename.
  if (parts.length >= 3) {
    return {
      baseName: parts.slice(0, -2).join("_"),
      tags: parts.slice(-2),
    };
  }

  return {
    baseName: path.basename(fileName, path.extname(fileName)),
    tags: [],
  };
}
