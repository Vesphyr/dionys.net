import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectRouteImages } from "../scripts/enhance-sitemap.mjs";
import { isAllowedPlaylistVersion, onRequest } from "../functions/music/[file].ts";
import { rehypeImageWidth } from "../src/plugins/rehype-enhancements.mjs";
import { fetchLocalPlaylistSongs } from "../src/scripts/music-player/player-meting.ts";

test("rehypeImageWidth wraps webp post images in AVIF picture with 480w/640w/840w while keeping original fallback", async () => {
  const src = "/assets/posts/trader-manual/chart01_kline-v3.webp";
  const diskThumb = path.join(
    process.cwd(),
    "public/assets/posts/trader-manual/chart01_kline-v3.thumb.avif",
  );
  if (!fs.existsSync(diskThumb)) {
    return;
  }

  const tree = {
    type: "root",
    children: [
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "img",
            properties: { src, alt: "K线图" },
            children: [],
          },
        ],
      },
    ],
  };

  await rehypeImageWidth()(tree);
  const child = tree.children[0].children[0] as {
    tagName: string;
    children: Array<{ tagName: string; properties: Record<string, unknown> }>;
  };

  assert.equal(child.tagName, "picture");
  const source = child.children[0];
  const img = child.children[1];
  assert.equal(source.tagName, "source");
  assert.equal(source.properties.type, "image/avif");
  const srcSet = String(source.properties.srcSet);
  assert.match(srcSet, /chart01_kline-v3\.thumb-480\.avif\?v=[0-9a-f]{8} 480w/);
  assert.match(srcSet, /chart01_kline-v3\.thumb-640\.avif\?v=[0-9a-f]{8} 640w/);
  assert.match(srcSet, /chart01_kline-v3\.thumb\.avif\?v=[0-9a-f]{8} 840w/);
  assert.equal(img.tagName, "img");
  assert.equal(img.properties.src, src);
  assert.equal(img.properties["data-src"], src);
});

test("parseUncategorizedParam rejects false/0/null and accepts empty/true/1", async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { window?: unknown }).window = {
    addEventListener: () => {},
    dispatchEvent: () => true,
  };
  (globalThis as { document?: unknown }).document = {
    readyState: "loading",
    addEventListener: () => {},
    querySelector: () => null,
  };
  try {
    const { parseUncategorizedParam } = await import(
      "../src/scripts/archive-panel.ts"
    );
    assert.equal(parseUncategorizedParam(null), false);
    assert.equal(parseUncategorizedParam("false"), false);
    assert.equal(parseUncategorizedParam(" FALSE "), false);
    assert.equal(parseUncategorizedParam("0"), false);
    assert.equal(parseUncategorizedParam(""), true);
    assert.equal(parseUncategorizedParam("true"), true);
    assert.equal(parseUncategorizedParam("1"), true);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDoc;
  }
});

test("fetchLocalPlaylistSongs throws when endpoint returns non-array JSON", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "unexpected" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  try {
    await assert.rejects(
      () =>
        fetchLocalPlaylistSongs({
          endpoint: "https://example.test/api/music/playlist",
          unknownSongLabel: "未知歌曲",
          unknownArtistLabel: "未知艺术家",
        }),
      /not an array/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("music file cache key ignores arbitrary ?v= query strings", async () => {
  assert.equal(isAllowedPlaylistVersion("not-a-valid-version"), false);
  const originalCaches = (globalThis as { caches?: unknown }).caches;
  const matchedUrls: string[] = [];
  (globalThis as { caches?: unknown }).caches = {
    default: {
      match: async (req: Request) => {
        matchedUrls.push(req.url);
        return undefined;
      },
      put: async () => undefined,
    },
  };
  try {
    const res = await onRequest({
      request: new Request("https://dionys.net/music/1.m4a?v=arbitrary-bust"),
      params: { file: "1.m4a" },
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
    assert.deepEqual(matchedUrls, ["https://dionys.net/music/1.m4a"]);
  } finally {
    (globalThis as { caches?: unknown }).caches = originalCaches;
  }
});

test("collectRouteImages scans nested post directories recursively", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dionys-sitemap-"));
  try {
    const nestedDir = path.join(tmpDir, "posts", "2026", "nested-trip");
    fs.mkdirSync(nestedDir, { recursive: true });
    fs.writeFileSync(
      path.join(nestedDir, "index.html"),
      `<!doctype html><html><body><h1>嵌套游记</h1><article class="custom-md"><img src="/assets/posts/demo/01.thumb.webp" data-src="/assets/posts/demo/01.jpg" alt="雪山"></article></body></html>`,
      "utf8",
    );

    const routeMap = collectRouteImages(
      tmpDir,
      tmpDir,
      "https://dionys.net/",
    );
    const images = routeMap.get("/posts/2026/nested-trip/");
    assert.ok(images, "expected nested post route images");
    assert.equal(images.length, 1);
    assert.equal(images[0].loc, "https://dionys.net/assets/posts/demo/01.jpg");
    assert.equal(images[0].title, "雪山");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
