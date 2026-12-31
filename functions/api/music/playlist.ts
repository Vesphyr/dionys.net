// @ts-ignore - JSON import is bundled by the build step.
import playlistData from "./playlist.json";

function hashString(input: string): string {
  // FNV-1a 32-bit hash, returned as 8-char hex. Stable per content.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function etagMatches(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const trimmed = ifNoneMatch.trim();
  if (trimmed === "*") return true;
  const normalize = (value: string) => value.trim().replace(/^W\//i, "");
  const target = normalize(etag);
  return trimmed.split(",").some((candidate) => normalize(candidate) === target);
}

function stampVersion(rawUrl: unknown, version: string): unknown {
  if (typeof rawUrl !== "string" || !rawUrl) return rawUrl;
  const isAbsolute = /^https?:\/\//i.test(rawUrl);
  const parsed = new URL(rawUrl, "https://music.local/");
  parsed.searchParams.set("v", version);
  return isAbsolute ? parsed.href : parsed.pathname + parsed.search;
}

const RAW_BODY = JSON.stringify(playlistData);
const ETAG = `"${hashString(RAW_BODY)}"`;
const VERSION = ETAG.slice(1, -1);
const VERSIONED_BODY = JSON.stringify(
  (playlistData as Array<Record<string, unknown>>).map((song) => ({
    ...song,
    url: stampVersion(song.url, VERSION),
    pic: stampVersion(song.pic, VERSION),
  })),
);
const BASE_HEADERS: Record<string, string> = {
  "content-type": "application/json; charset=utf-8",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "cache-control":
    "public, max-age=300, s-maxage=300, stale-while-revalidate=86400",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  etag: ETAG,
};

function handlePlaylistRequest(context: { request: Request }): Response {
  const ifNoneMatch = context.request.headers.get("if-none-match");
  if (etagMatches(ifNoneMatch, ETAG)) {
    return new Response(null, { status: 304, headers: BASE_HEADERS });
  }
  const body = context.request.method === "HEAD" ? null : VERSIONED_BODY;
  return new Response(body, { status: 200, headers: BASE_HEADERS });
}

export const onRequestGet = (context: { request: Request }) =>
  handlePlaylistRequest(context);

export const onRequestHead = (context: { request: Request }) =>
  handlePlaylistRequest(context);
