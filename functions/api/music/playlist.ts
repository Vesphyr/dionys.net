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

export const onRequestGet = (context: { request: Request }) => {
  const body = JSON.stringify(playlistData);
  const etag = `"${hashString(body)}"`;
  const ifNoneMatch = context.request.headers.get("if-none-match");

  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "cache-control":
      "public, max-age=300, s-maxage=300, stale-while-revalidate=86400",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "strict-transport-security": "max-age=31536000; includeSubDomains",
    etag,
  };

  if (etagMatches(ifNoneMatch, etag)) {
    return new Response(null, { status: 304, headers });
  }

  const version = etag.replace(/"/g, "");
  const versioned = (playlistData as Array<Record<string, unknown>>).map(
    (song) => ({
      ...song,
      url: stampVersion(song.url, version),
      pic: stampVersion(song.pic, version),
    }),
  );

  return new Response(JSON.stringify(versioned), { status: 200, headers });
};
