type RequestContext = {
  request: Request;
  params: {
    file?: string | string[];
  };
  env: {
    ASSETS: {
      fetch: (request: Request | URL | string) => Promise<Response>;
    };
  };
};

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

  const assetUrl = new URL(request.url);
  assetUrl.search = "";

  const assetResponse = await env.ASSETS.fetch(
    new Request(assetUrl.toString(), { method: "GET" }),
  );
  if (!assetResponse.ok) {
    return assetResponse;
  }

  const buffer = await assetResponse.arrayBuffer();
  const totalLength = buffer.byteLength;

  const baseHeaders = new Headers({
    "content-type": assetResponse.headers.get("content-type") || "audio/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400",
    "access-control-allow-origin": "*",
  });

  const etag = assetResponse.headers.get("etag");
  if (etag) {
    baseHeaders.set("etag", etag);
  }

  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) {
    baseHeaders.set("content-length", String(totalLength));
    return new Response(request.method === "HEAD" ? null : buffer, {
      status: 200,
      headers: baseHeaders,
    });
  }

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
