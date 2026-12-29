import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

export const OG_CARD_WIDTH = 1200;
export const OG_CARD_HEIGHT = 630;

const ogHashCache = new Map<string, string>();

export function sanitizeOgKey(rawKey: string): string {
  return String(rawKey || "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\//g, "--")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function getFileHash(diskPath: string): string {
  const cached = ogHashCache.get(diskPath);
  if (cached !== undefined) return cached;
  const hash = crypto
    .createHash("sha1")
    .update(fs.readFileSync(diskPath))
    .digest("hex")
    .slice(0, 8);
  ogHashCache.set(diskPath, hash);
  return hash;
}

export function resolveGeneratedOgImage(
  rawKey: string,
  fallback?: string,
): { image?: string; width?: number; height?: number } {
  const safeKey = sanitizeOgKey(rawKey);
  if (!safeKey) {
    return { image: fallback };
  }
  const diskPath = path.join(process.cwd(), "public", "og", `${safeKey}.png`);
  if (!fs.existsSync(diskPath)) {
    return { image: fallback };
  }
  const hash = getFileHash(diskPath);
  return {
    image: `/og/${safeKey}.png?v=${hash}`,
    width: OG_CARD_WIDTH,
    height: OG_CARD_HEIGHT,
  };
}
