import assert from "node:assert/strict";
import test from "node:test";
import {
  extractScriptHashes,
  rewriteHeadersCsp,
  sha256Csp,
} from "../scripts/csp-script-hashes.mjs";

test("extractScriptHashes skips ld+json, hashes executable scripts, inline styles, and event attrs, and ignores prose/pre text", () => {
  const inlineCode = "window.__boot = true;";
  const inlineStyle = ".hero{color:red}";
  const onloadCode = "this.onload=null;this.rel='stylesheet'";
  const html = `<!doctype html>
<html>
  <head>
    <link rel="preload" as="style" href="/a.css" onload="${onloadCode}" />
    <script type="application/ld+json">{"@type":"WebSite"}</script>
    <script src="/external.js"></script>
    <script>${inlineCode}</script>
    <style>${inlineStyle}</style>
    <style></style>
  </head>
  <body>
    <pre><code onclick="fake()">const x = 'onload="ignored()"';</code></pre>
    <p>Text mentioning onclick="notAnAttr()"</p>
  </body>
</html>`;

  const { scriptHashes, attrHashes, styleHashes } = extractScriptHashes(html);
  assert.deepEqual([...scriptHashes], [sha256Csp(inlineCode)]);
  assert.deepEqual([...attrHashes], [sha256Csp(onloadCode)]);
  assert.deepEqual([...styleHashes], [sha256Csp(inlineStyle)]);
});

test("rewriteHeadersCsp replaces unsafe-inline while keeping external hosts and enforcing line limit", () => {
  const headers = `/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://giscus.app; style-src 'self' 'unsafe-inline' https://giscus.app;
`;
  const scriptHash = sha256Csp("console.log(1)");
  const attrHash = sha256Csp("this.rel='stylesheet'");
  const styleHash = sha256Csp(".a{color:#fff}");

  const updated = rewriteHeadersCsp(
    headers,
    new Set([scriptHash]),
    new Set([attrHash]),
    new Set([styleHash]),
  );

  assert.doesNotMatch(updated, /script-src[^;]*'unsafe-inline'/);
  assert.doesNotMatch(updated, /style-src(?:-elem)?\s[^;]*'unsafe-inline'/);
  assert.ok(updated.includes(scriptHash));
  assert.ok(updated.includes("https://static.cloudflareinsights.com https://giscus.app"));
  assert.ok(updated.includes(`script-src-attr 'unsafe-hashes' ${attrHash};`));
  assert.ok(updated.includes("style-src 'self' https://giscus.app;"));
  assert.ok(
    updated.includes(`style-src-elem 'self' ${styleHash} https://giscus.app;`),
  );
  assert.ok(updated.includes("style-src-attr 'unsafe-inline';"));

  const noAttrs = rewriteHeadersCsp(headers, new Set([scriptHash]), new Set());
  assert.ok(noAttrs.includes("script-src-attr 'none';"));
  assert.doesNotMatch(noAttrs, /unsafe-hashes/);

  assert.throws(
    () => rewriteHeadersCsp("/*\n  X-Test: 1\n", new Set([scriptHash]), new Set()),
    /no Content-Security-Policy/,
  );

  const tooManyHashes = new Set(
    Array.from({ length: 60 }, (_, i) => sha256Csp(`script-${i}`)),
  );
  assert.throws(
    () => rewriteHeadersCsp(headers, tooManyHashes, new Set()),
    /exceeds safe Cloudflare Pages limit/,
  );
});
