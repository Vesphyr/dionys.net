import * as fs from "node:fs";
import * as path from "node:path";
import sharp from "sharp";

export type OgImageDimensions = {
  width: number;
  height: number;
};

const dimensionPromiseCache = new Map<
  string,
  Promise<OgImageDimensions | null>
>();

export function resolveLocalOgImageDimensions(
  ogImageUrl: string,
  siteOrigin: URL | string,
): Promise<OgImageDimensions | null> {
  if (!ogImageUrl) return Promise.resolve(null);

  let parsedImage: URL;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(String(siteOrigin));
    parsedImage = new URL(ogImageUrl, parsedOrigin);
  } catch {
    return Promise.resolve(null);
  }

  if (
    parsedImage.origin !== parsedOrigin.origin ||
    !parsedImage.pathname.startsWith("/")
  ) {
    return Promise.resolve(null);
  }

  const cacheKey = decodeURIComponent(parsedImage.pathname);
  const cached = dimensionPromiseCache.get(cacheKey);
  if (cached) return cached;

  const pending = (async (): Promise<OgImageDimensions | null> => {
    try {
      const diskPath = path.join(process.cwd(), "public", cacheKey.slice(1));
      if (!fs.existsSync(diskPath)) return null;
      const meta = await sharp(diskPath).metadata();
      if (!meta.width || !meta.height) return null;
      const swapped =
        typeof meta.orientation === "number" &&
        meta.orientation >= 5 &&
        meta.orientation <= 8;
      return swapped
        ? { width: meta.height, height: meta.width }
        : { width: meta.width, height: meta.height };
    } catch {
      return null;
    }
  })();

  dimensionPromiseCache.set(cacheKey, pending);
  return pending;
}
