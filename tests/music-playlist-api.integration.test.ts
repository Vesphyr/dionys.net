import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet, onRequestHead } from "../functions/api/music/playlist.ts";

test("music playlist api returns local tracks without contacting upstream", async () => {
  const response = await onRequestGet({
    request: new Request("https://dionys.com/api/music/playlist"),
  });

  assert.equal(response.status, 200);

  const payload = (await response.json()) as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(payload) && payload.length > 0);

  for (const song of payload) {
    assert.equal(typeof song.id, "number");
    assert.equal(typeof song.name, "string");
    assert.equal(typeof song.artist, "string");
    assert.equal(typeof song.url, "string");
    // Audio is served straight from the self-hosted static file, so the browser
    // gets real Range support (206) instead of a proxied 200 with the whole audio file.
    // The playlist stamps a ?v=<etag> param onto every URL to bust stale caches.
    assert.match(
      String(song.url),
      /^\/music\/\d+\.m4a\?v=[0-9a-f]{8}$/,
      `url ${song.url} should point at the local static m4a with a version param`,
    );
    if (typeof song.pic === "string" && song.pic.length > 0) {
      assert.match(
        song.pic,
        /\?v=[0-9a-f]{8}$/,
        `pic ${song.pic} should include a version param`,
      );
    }
  }

  assert.match(response.headers.get("cache-control") ?? "", /s-maxage=\d+/);
  assert.equal(
    response.headers.get("content-security-policy"),
    "default-src 'none'; frame-ancestors 'none'",
  );
});

test("music playlist api returns 304 when the etag matches", async () => {
  const first = await onRequestGet({
    request: new Request("https://dionys.com/api/music/playlist"),
  });
  const etag = first.headers.get("etag");
  assert.ok(etag, "response should expose an ETag header");

  const second = await onRequestGet({
    request: new Request("https://dionys.com/api/music/playlist", {
      headers: { "if-none-match": etag },
    }),
  });
  assert.equal(second.status, 304);

  const weakAndList = await onRequestGet({
    request: new Request("https://dionys.com/api/music/playlist", {
      headers: { "if-none-match": `"other", W/${etag}` },
    }),
  });
  assert.equal(weakAndList.status, 304);
});

test("music playlist api supports HEAD requests with matching ETag and empty body", async () => {
  const headOk = await onRequestHead({
    request: new Request("https://dionys.com/api/music/playlist", {
      method: "HEAD",
    }),
  });
  assert.equal(headOk.status, 200);
  assert.equal(await headOk.text(), "");
  const etag = headOk.headers.get("etag");
  assert.ok(etag);

  const headNotModified = await onRequestHead({
    request: new Request("https://dionys.com/api/music/playlist", {
      method: "HEAD",
      headers: { "if-none-match": etag },
    }),
  });
  assert.equal(headNotModified.status, 304);
  assert.equal(await headNotModified.text(), "");
});
