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
  };
};

const IMMUTABLE_AUDIO_CACHE_CONTROL = "public, max-age=31536000, immutable";

function parseRangeHeader(
  rangeHeader: string,
  totalLength: number,
): { start: number; end: number } | "unsatisfiable" {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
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

function getEdgeCache(): Cache | undefined {
  return (globalThis as { caches?: { default?: Cache } }).caches?.default;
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
    return env.ASSETS.fetch(request);
  }

  // Keep ?v=<etag> in the cache key so playlist updates immediately bypass old
  // edge entries while stripping it when fetching the static asset file.
  const requestUrl = new URL(request.url);
  const cacheUrl = new URL(requestUrl.pathname, requestUrl.origin);
  const version = requestUrl.searchParams.get("v");
  if (version) {
    cacheUrl.searchParams.set("v", version);
  }
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });

  const assetUrl = new URL(requestUrl.pathname, requestUrl.origin);
  const edgeCache = getEdgeCache();

  let fullResponse = edgeCache ? await edgeCache.match(cacheKey) : undefined;
  let edgeStatus: "HIT" | "MISS" = fullResponse ? "HIT" : "MISS";

  if (!fullResponse) {
    const assetResponse = await env.ASSETS.fetch(
      new Request(assetUrl.toString(), { method: "GET" }),
    );
    if (!assetResponse.ok) {
      return assetResponse;
    }

    const cacheHeaders = new Headers({
      "content-type": assetResponse.headers.get("content-type") || "audio/mp4",
      "accept-ranges": "bytes",
      "cache-control": IMMUTABLE_AUDIO_CACHE_CONTROL,
      "access-control-allow-origin": "*",
    });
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

    if (edgeCache) {
      const putPromise = edgeCache.put(cacheKey, fullResponse.clone());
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

  const etag = fullResponse.headers.get("etag");
  if (etag) {
    baseHeaders.set("etag", etag);
    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === etag) {
      void fullResponse.body?.cancel();
      return new Response(null, { status: 304, headers: baseHeaders });
    }
  }

  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) {
    const contentLength = fullResponse.headers.get("content-length");
    if (contentLength) {
      baseHeaders.set("content-length", contentLength);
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

  const buffer = await fullResponse.arrayBuffer();
  const totalLength = buffer.byteLength;
  const parsedRange = parseRangeHeader(rangeHeader, totalLength);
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
