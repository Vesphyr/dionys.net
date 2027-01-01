import playlistData from "../api/music/playlist.json";

interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array>;
  size: number;
  httpEtag?: string;
  httpMetadata?: {
    contentType?: string;
  };
  range?: { offset: number; length: number };
}

interface R2BucketLike {
  get: (
    key: string,
    options?: {
      range?: { offset: number; length?: number };
    },
  ) => Promise<R2ObjectBodyLike | null>;
}

type RequestContext = {
  request: Request;
  params: {
    file?: string | string[];
  };
  waitUntil?: (promise: Promise<unknown>) => void;
  env: {
    ASSETS: {
      fetch: (request: Request | URL | string) => Promise<Response>;
    };
    /** Optional Cloudflare R2 binding ("MUSIC_BUCKET") holding music/<file>.m4a */
    MUSIC_BUCKET?: R2BucketLike;
  };
};

function hashPlaylistString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const CURRENT_PLAYLIST_VERSION = hashPlaylistString(JSON.stringify(playlistData));

export function isAllowedPlaylistVersion(version: string): boolean {
  return version === CURRENT_PLAYLIST_VERSION;
}

const IMMUTABLE_AUDIO_CACHE_CONTROL = "public, max-age=31536000, immutable";
const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};

export function etagMatches(
  ifNoneMatch: string | null,
  etag: string | null,
): boolean {
  if (!ifNoneMatch || !etag) return false;
  const trimmed = ifNoneMatch.trim();
  if (trimmed === "*") return true;
  const normalize = (value: string) => value.trim().replace(/^W\//i, "");
  const target = normalize(etag);
  return trimmed.split(",").some((candidate) => normalize(candidate) === target);
}

export function parseRangeHeader(
  rangeHeader: string,
  totalLength: number,
): { start: number; end: number } | "multi" | "unsatisfiable" {
  const trimmed = rangeHeader.trim();
  if (trimmed.includes(",")) {
    return "multi";
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(trimmed);
  if (!match) return "unsatisfiable";

  const [, rawStart, rawEnd] = match;
  if (rawStart === "" && rawEnd === "") return "unsatisfiable";

  let start: number;
  let end: number;

  if (rawStart === "") {
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return "unsatisfiable";
    }
    start = Math.max(totalLength - suffixLength, 0);
    end = totalLength - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === "" ? totalLength - 1 : Number(rawEnd);
  }

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start >= totalLength ||
    end < start
  ) {
    return "unsatisfiable";
  }

  return {
    start,
    end: Math.min(end, totalLength - 1),
  };
}

/**
 * Stream only bytes [start, end] (inclusive) from a ReadableStream without
 * buffering the entire audio file into Worker memory.
 */
export function sliceReadableStream(
  body: ReadableStream<Uint8Array>,
  start: number,
  end: number,
): ReadableStream<Uint8Array> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let offset = 0;
  let finished = false;

  const closeReader = async (cancelUpstream: boolean) => {
    const activeReader = reader;
    reader = null;
    if (!activeReader) return;
    try {
      if (cancelUpstream) {
        await activeReader.cancel();
      }
    } finally {
      activeReader.releaseLock();
    }
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (finished) return;
      if (!reader) {
        reader = body.getReader();
      }
      try {
        while (offset <= end) {
          const { done, value } = await reader.read();
          if (done || !value) {
            finished = true;
            await closeReader(false);
            controller.close();
            return;
          }

          const chunkStart = offset;
          const chunkEnd = offset + value.byteLength - 1;
          offset += value.byteLength;

          if (chunkEnd < start) continue;

          const sliceStart = Math.max(0, start - chunkStart);
          const sliceEnd = Math.min(value.byteLength, end - chunkStart + 1);
          const slice = value.subarray(sliceStart, sliceEnd);

          if (chunkEnd >= end) {
            finished = true;
            controller.enqueue(slice);
            await closeReader(true);
            controller.close();
            return;
          }

          controller.enqueue(slice);
          return;
        }
        finished = true;
        await closeReader(true);
        controller.close();
      } catch (err) {
        finished = true;
        await closeReader(false).catch(() => {});
        controller.error(err);
      }
    },
    async cancel(reason) {
      finished = true;
      const activeReader = reader;
      reader = null;
      if (!activeReader) return;
      try {
        await activeReader.cancel(reason);
      } finally {
        activeReader.releaseLock();
      }
    },
  });
}

function getEdgeCache(): Cache | undefined {
  return (globalThis as { caches?: { default?: Cache } }).caches?.default;
}

function applySecurityHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
}

export const onRequest = async (context: RequestContext): Promise<Response> => {
  const { request, env } = context;
  const rawFile = Array.isArray(context.params.file)
    ? context.params.file[0]
    : context.params.file;

  if (
    !rawFile ||
    !rawFile.endsWith(".m4a") ||
    (request.method !== "GET" && request.method !== "HEAD")
  ) {
    try {
      const passThrough = await env.ASSETS.fetch(request);
      const headers = new Headers(passThrough.headers);
      applySecurityHeaders(headers);
      return new Response(passThrough.body, {
        status: passThrough.status,
        statusText: passThrough.statusText,
        headers,
      });
    } catch (error) {
      console.error("music:passthrough", error);
      const headers = new Headers({
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      });
      applySecurityHeaders(headers);
      return new Response("Bad Gateway", { status: 502, headers });
    }
  }

  // Keep ?v=<etag> in the cache key only when it matches the bundled playlist
  // version so playlist updates bypass old edge entries without letting
  // arbitrary query strings bloat or bypass the Cloudflare Cache API.
  const requestUrl = new URL(request.url);
  const cacheUrl = new URL(requestUrl.pathname, requestUrl.origin);
  const version = requestUrl.searchParams.get("v");
  if (version && isAllowedPlaylistVersion(version)) {
    cacheUrl.searchParams.set("v", version);
  }
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });
  const rangeHeader = request.headers.get("range");

  const assetUrl = new URL(requestUrl.pathname, requestUrl.origin);
  const edgeCache = getEdgeCache();
  // Avoid Response.clone() / ReadableStream.tee() + caches.default.put on HEAD
  // and Range requests, where canceling the sliced/HEAD branch early can stall
  // Cloudflare Workers on cold MISSes.
  const shouldPopulateCache =
    Boolean(edgeCache) && request.method === "GET" && !rangeHeader;

  let fullResponse: Response | undefined;
  if (edgeCache) {
    try {
      fullResponse = await edgeCache.match(cacheKey);
    } catch (error) {
      console.error("music:cache-match", error);
    }
  }
  const edgeStatus: "HIT" | "MISS" = fullResponse ? "HIT" : "MISS";

  if (!fullResponse && env.MUSIC_BUCKET) {
    try {
      const r2Object = await env.MUSIC_BUCKET.get(`music/${rawFile}`);
      if (r2Object) {
        const cacheHeaders = new Headers({
          "content-type": r2Object.httpMetadata?.contentType || "audio/mp4",
          "content-length": String(r2Object.size),
          "accept-ranges": "bytes",
          "cache-control": IMMUTABLE_AUDIO_CACHE_CONTROL,
          "access-control-allow-origin": "*",
          "x-audio-origin": "r2",
        });
        applySecurityHeaders(cacheHeaders);
        if (r2Object.httpEtag) {
          cacheHeaders.set("etag", r2Object.httpEtag);
        }
        fullResponse = new Response(r2Object.body, {
          status: 200,
          headers: cacheHeaders,
        });
        if (edgeCache && shouldPopulateCache) {
          const putPromise = edgeCache
            .put(cacheKey, fullResponse.clone())
            .catch((err) => {
              console.error("music:cache-put", err);
            });
          if (typeof context.waitUntil === "function") {
            context.waitUntil(putPromise);
          } else {
            await putPromise;
          }
        }
      }
    } catch (error) {
      console.error("music:r2-get", error);
    }
  }

  if (!fullResponse) {
    let assetResponse: Response;
    try {
      assetResponse = await env.ASSETS.fetch(
        new Request(assetUrl.toString(), { method: "GET" }),
      );
    } catch (error) {
      console.error("music:asset-fetch", error);
      const headers = new Headers({
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      });
      applySecurityHeaders(headers);
      return new Response("Bad Gateway", { status: 502, headers });
    }
    if (!assetResponse.ok) {
      const errorHeaders = new Headers(assetResponse.headers);
      applySecurityHeaders(errorHeaders);
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers: errorHeaders,
      });
    }

    const cacheHeaders = new Headers({
      "content-type": assetResponse.headers.get("content-type") || "audio/mp4",
      "accept-ranges": "bytes",
      "cache-control": IMMUTABLE_AUDIO_CACHE_CONTROL,
      "access-control-allow-origin": "*",
    });
    applySecurityHeaders(cacheHeaders);
    const contentLength = assetResponse.headers.get("content-length");
    if (contentLength) {
      cacheHeaders.set("content-length", contentLength);
    }
    const etag = assetResponse.headers.get("etag");
    if (etag) {
      cacheHeaders.set("etag", etag);
    }

    fullResponse = new Response(assetResponse.body, {
      status: 200,
      headers: cacheHeaders,
    });

    if (edgeCache && shouldPopulateCache) {
      const putPromise = edgeCache
        .put(cacheKey, fullResponse.clone())
        .catch((err) => {
          console.error("music:cache-put", err);
        });
      if (typeof context.waitUntil === "function") {
        context.waitUntil(putPromise);
      } else {
        await putPromise;
      }
    }
  }

  const baseHeaders = new Headers({
    "content-type": fullResponse.headers.get("content-type") || "audio/mp4",
    "accept-ranges": "bytes",
    "cache-control": IMMUTABLE_AUDIO_CACHE_CONTROL,
    "access-control-allow-origin": "*",
    "x-edge-cache": edgeStatus,
  });
  applySecurityHeaders(baseHeaders);

  const etag = fullResponse.headers.get("etag");
  if (etag) {
    baseHeaders.set("etag", etag);
    const ifNoneMatch = request.headers.get("if-none-match");
    if (etagMatches(ifNoneMatch, etag)) {
      void fullResponse.body?.cancel();
      return new Response(null, { status: 304, headers: baseHeaders });
    }
  }

  const rawLength = fullResponse.headers.get("content-length");
  const knownLength = rawLength !== null ? Number(rawLength) : Number.NaN;
  const hasValidLength = Number.isInteger(knownLength) && knownLength >= 0;

  if (!rangeHeader) {
    if (rawLength) {
      baseHeaders.set("content-length", rawLength);
    }
    if (request.method === "HEAD") {
      void fullResponse.body?.cancel();
      return new Response(null, { status: 200, headers: baseHeaders });
    }
    return new Response(fullResponse.body, {
      status: 200,
      headers: baseHeaders,
    });
  }

  if (hasValidLength && fullResponse.body) {
    const parsedRange = parseRangeHeader(rangeHeader, knownLength);
    if (parsedRange === "multi") {
      baseHeaders.set("content-length", String(knownLength));
      if (request.method === "HEAD") {
        void fullResponse.body.cancel();
        return new Response(null, { status: 200, headers: baseHeaders });
      }
      return new Response(fullResponse.body, {
        status: 200,
        headers: baseHeaders,
      });
    }
    if (parsedRange === "unsatisfiable") {
      void fullResponse.body.cancel();
      baseHeaders.set("content-range", `bytes */${knownLength}`);
      baseHeaders.set("content-length", "0");
      return new Response(null, {
        status: 416,
        headers: baseHeaders,
      });
    }

    const { start, end } = parsedRange;
    const rangeLength = end - start + 1;
    baseHeaders.set("content-range", `bytes ${start}-${end}/${knownLength}`);
    baseHeaders.set("content-length", String(rangeLength));

    if (request.method === "HEAD") {
      void fullResponse.body.cancel();
      return new Response(null, { status: 206, headers: baseHeaders });
    }

    return new Response(sliceReadableStream(fullResponse.body, start, end), {
      status: 206,
      headers: baseHeaders,
    });
  }

  // Fallback only when upstream content-length is unavailable.
  const buffer = await fullResponse.arrayBuffer();
  const totalLength = buffer.byteLength;
  const parsedRange = parseRangeHeader(rangeHeader, totalLength);
  if (parsedRange === "multi") {
    baseHeaders.set("content-length", String(totalLength));
    return new Response(request.method === "HEAD" ? null : buffer, {
      status: 200,
      headers: baseHeaders,
    });
  }
  if (parsedRange === "unsatisfiable") {
    baseHeaders.set("content-range", `bytes */${totalLength}`);
    baseHeaders.set("content-length", "0");
    return new Response(null, {
      status: 416,
      headers: baseHeaders,
    });
  }

  const { start, end } = parsedRange;
  const slice = buffer.slice(start, end + 1);
  baseHeaders.set("content-range", `bytes ${start}-${end}/${totalLength}`);
  baseHeaders.set("content-length", String(slice.byteLength));

  return new Response(request.method === "HEAD" ? null : slice, {
    status: 206,
    headers: baseHeaders,
  });
};
