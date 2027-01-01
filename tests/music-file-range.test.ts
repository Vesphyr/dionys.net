import assert from "node:assert/strict";
import test from "node:test";
import {
  etagMatches,
  onRequest,
  parseRangeHeader,
  sliceReadableStream,
} from "../functions/music/[file].ts";

function makeStream(data: Uint8Array, chunkSize = 4): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= data.byteLength) {
        controller.close();
        return;
      }
      controller.enqueue(data.slice(offset, offset + chunkSize));
      offset += chunkSize;
    },
  });
}

function makeContext(
  request: Request,
  file: string,
  assetsHandler: (req: Request) => Response,
) {
  return {
    request,
    params: { file },
    env: {
      ASSETS: {
        fetch: async (req: Request | URL | string) =>
          assetsHandler(req instanceof Request ? req : new Request(String(req))),
      },
    },
  };
}

function assertSecurityHeaders(headers: Headers) {
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(
    headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(
    headers.get("strict-transport-security"),
    "max-age=31536000; includeSubDomains",
  );
}

test("etagMatches handles strong, weak, comma-list, and wildcard ETags", () => {
  assert.equal(etagMatches('"abc"', '"abc"'), true);
  assert.equal(etagMatches('W/"abc"', '"abc"'), true);
  assert.equal(etagMatches('"xyz", W/"abc"', '"abc"'), true);
  assert.equal(etagMatches("*", '"abc"'), true);
  assert.equal(etagMatches('"xyz"', '"abc"'), false);
});

test("parseRangeHeader parses valid, suffix, multi, and unsatisfiable ranges", () => {
  assert.deepEqual(parseRangeHeader("bytes=2-5", 10), { start: 2, end: 5 });
  assert.deepEqual(parseRangeHeader("bytes=-3", 10), { start: 7, end: 9 });
  assert.equal(parseRangeHeader("bytes=0-1, 4-5", 10), "multi");
  assert.equal(parseRangeHeader("bytes=20-25", 10), "unsatisfiable");
});

test("music file handler streams 206 byte slices with security headers", async () => {
  const bytes = new TextEncoder().encode("0123456789abcdef");
  const response = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/1.m4a", {
        headers: { range: "bytes=3-9" },
      }),
      "1.m4a",
      () =>
        new Response(makeStream(bytes, 3), {
          status: 200,
          headers: {
            "content-type": "audio/mp4",
            "content-length": String(bytes.byteLength),
            etag: '"audio-v1"',
          },
        }),
    ),
  );

  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 3-9/16");
  assert.equal(response.headers.get("content-length"), "7");
  assertSecurityHeaders(response.headers);
  assert.equal(await response.text(), "3456789");
});

test("music file handler returns 416 for out-of-bounds range", async () => {
  const bytes = new TextEncoder().encode("0123456789");
  const response = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/1.m4a", {
        headers: { range: "bytes=20-30" },
      }),
      "1.m4a",
      () =>
        new Response(makeStream(bytes), {
          status: 200,
          headers: {
            "content-length": String(bytes.byteLength),
            etag: '"audio-v1"',
          },
        }),
    ),
  );

  assert.equal(response.status, 416);
  assert.equal(response.headers.get("content-range"), "bytes */10");
  assertSecurityHeaders(response.headers);
});

test("music file handler falls back to 200 full stream for multi-range requests", async () => {
  const bytes = new TextEncoder().encode("0123456789");
  const response = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/1.m4a", {
        headers: { range: "bytes=0-1, 4-5" },
      }),
      "1.m4a",
      () =>
        new Response(makeStream(bytes), {
          status: 200,
          headers: {
            "content-length": String(bytes.byteLength),
            etag: '"audio-v1"',
          },
        }),
    ),
  );

  assert.equal(response.status, 200);
  assertSecurityHeaders(response.headers);
  assert.equal(await response.text(), "0123456789");
});

test("music file handler honors weak ETag with 304 and keeps security headers on errors", async () => {
  const notModified = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/1.m4a", {
        headers: { "if-none-match": 'W/"abc"' },
      }),
      "1.m4a",
      () =>
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: {
            "content-length": "3",
            etag: '"abc"',
          },
        }),
    ),
  );
  assert.equal(notModified.status, 304);
  assertSecurityHeaders(notModified.headers);

  const missing = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/missing.m4a"),
      "missing.m4a",
      () => new Response("Not Found", { status: 404 }),
    ),
  );
  assert.equal(missing.status, 404);
  assertSecurityHeaders(missing.headers);
});

test("sliceReadableStream pulls upstream lazily and stops on cancel", async () => {
  let reads = 0;
  let cancelled = false;
  const upstream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (reads >= 10) {
        controller.close();
        return;
      }
      reads += 1;
      controller.enqueue(new Uint8Array([reads, reads, reads, reads]));
    },
    cancel() {
      cancelled = true;
    },
  });

  const sliced = sliceReadableStream(upstream, 0, 39);
  const reader = sliced.getReader();
  const first = await reader.read();
  assert.equal(first.done, false);
  assert.ok(reads <= 2, `expected lazy pull, got ${reads} reads`);

  await reader.cancel("done");
  assert.equal(cancelled, true);
});

test("music file handler applies security headers on passthrough and tolerates cache put rejection", async () => {
  const passthrough = await onRequest(
    makeContext(
      new Request("https://dionys.net/music/cover.jpg"),
      "cover.jpg",
      () =>
        new Response("img", {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        }),
    ),
  );
  assert.equal(passthrough.status, 200);
  assertSecurityHeaders(passthrough.headers);

  const originalCaches = (globalThis as { caches?: unknown }).caches;
  const pending: Promise<unknown>[] = [];
  (globalThis as { caches?: unknown }).caches = {
    default: {
      match: async () => undefined,
      put: async () => {
        throw new Error("cache quota exceeded");
      },
    },
  };
  try {
    const res = await onRequest({
      request: new Request("https://dionys.net/music/1.m4a"),
      params: { file: "1.m4a" },
      waitUntil: (p: Promise<unknown>) => pending.push(p),
      env: {
        ASSETS: {
          fetch: async () =>
            new Response(new Uint8Array([1, 2, 3]), {
              status: 200,
              headers: { "content-length": "3" },
            }),
        },
      },
    });
    assert.equal(res.status, 200);
    assertSecurityHeaders(res.headers);
    await Promise.all(pending);
  } finally {
    (globalThis as { caches?: unknown }).caches = originalCaches;
  }
});

test("music file handler skips edgeCache.put on HEAD and Range requests", async () => {
  const originalCaches = (globalThis as { caches?: unknown }).caches;
  let putCalls = 0;
  (globalThis as { caches?: unknown }).caches = {
    default: {
      match: async () => undefined,
      put: async () => {
        putCalls += 1;
      },
    },
  };
  try {
    const bytes = new TextEncoder().encode("0123456789abcdef");
    const headRes = await onRequest(
      makeContext(
        new Request("https://dionys.net/music/1.m4a", { method: "HEAD" }),
        "1.m4a",
        () =>
          new Response(makeStream(bytes, 4), {
            status: 200,
            headers: {
              "content-type": "audio/mp4",
              "content-length": String(bytes.byteLength),
            },
          }),
      ),
    );
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get("accept-ranges"), "bytes");
    assert.equal(putCalls, 0);

    const rangeRes = await onRequest(
      makeContext(
        new Request("https://dionys.net/music/1.m4a", {
          headers: { range: "bytes=0-3" },
        }),
        "1.m4a",
        () =>
          new Response(makeStream(bytes, 4), {
            status: 200,
            headers: {
              "content-type": "audio/mp4",
              "content-length": String(bytes.byteLength),
            },
          }),
      ),
    );
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get("content-range"), "bytes 0-3/16");
    assert.equal(await rangeRes.text(), "0123");
    assert.equal(putCalls, 0);
  } finally {
    (globalThis as { caches?: unknown }).caches = originalCaches;
  }
});
