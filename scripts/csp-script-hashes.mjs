// Post-build: tighten CSP script-src from 'unsafe-inline' to exact SHA-256 hashes.
//
// Parses dist/**/*.html using node-html-parser (ignoring non-executable data
// scripts like application/ld+json and ignoring on* strings inside prose/code),
// hashes executable inline <script> blocks and HTML event-handler attributes,
// and rewrites the CSP header in dist/_headers while preserving allowed external
// script hosts (e.g. Cloudflare Insights, Giscus).
//
// Fails loudly if the CSP directive is missing, unchanged, still allows
// 'unsafe-inline' in script-src, or exceeds Cloudflare Pages' header line limit.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";

const EXECUTABLE_SCRIPT_TYPES = new Set([
  "",
  "text/javascript",
  "application/javascript",
  "module",
]);
const EVENT_ATTR_NAME_RE = /^on[a-z]+$/i;
const MAX_CSP_LINE_LENGTH = 1900;

export function sha256Csp(content) {
  return `'sha256-${crypto.createHash("sha256").update(content, "utf8").digest("base64")}'`;
}

export function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function collectElementHashes(node, scriptHashes, attrHashes, styleHashes) {
  if (!node || node.nodeType !== 1) return;

  const tagName = (node.tagName || "").toLowerCase();
  const attrs = node.attributes || {};

  if (tagName === "script" && !("src" in attrs)) {
    const rawType = (attrs.type || "").trim().toLowerCase();
    const baseType = rawType.split(";", 1)[0].trim();
    if (EXECUTABLE_SCRIPT_TYPES.has(baseType)) {
      scriptHashes.add(sha256Csp(node.rawText ?? ""));
    }
  } else if (tagName === "style") {
    const rawCss = node.rawText ?? "";
    if (rawCss.length > 0) {
      styleHashes.add(sha256Csp(rawCss));
    }
  }

  for (const [attrName, attrValue] of Object.entries(attrs)) {
    if (EVENT_ATTR_NAME_RE.test(attrName)) {
      attrHashes.add(sha256Csp(decodeEntities(String(attrValue ?? ""))));
    }
  }

  for (const child of node.childNodes || []) {
    collectElementHashes(child, scriptHashes, attrHashes, styleHashes);
  }
}

export function extractScriptHashes(html) {
  const scriptHashes = new Set();
  const attrHashes = new Set();
  const styleHashes = new Set();
  const root = parse(html, {
    blockTextElements: {
      script: true,
      noscript: true,
      style: true,
      pre: true,
    },
  });
  collectElementHashes(root, scriptHashes, attrHashes, styleHashes);
  for (const child of root.childNodes || []) {
    collectElementHashes(child, scriptHashes, attrHashes, styleHashes);
  }
  return { scriptHashes, attrHashes, styleHashes };
}

export function rewriteHeadersCsp(
  headers,
  scriptHashes,
  attrHashes,
  styleHashes = new Set(),
) {
  if (!headers.includes("Content-Security-Policy:")) {
    throw new Error(
      "csp-script-hashes: no Content-Security-Policy header found in dist/_headers",
    );
  }

  const scriptSrcRe = /script-src\s+'self'\s+'unsafe-inline'([^;]*);/;
  const match = scriptSrcRe.exec(headers);
  if (!match) {
    throw new Error(
      `csp-script-hashes: expected "script-src 'self' 'unsafe-inline'...;" directive in dist/_headers`,
    );
  }

  const extraHosts = match[1].trim();
  const parts = ["script-src 'self'", ...[...scriptHashes].sort()];
  if (extraHosts) {
    parts.push(extraHosts);
  }
  const scriptSrcDirective = `${parts.join(" ")};`;
  const scriptSrcAttrDirective =
    attrHashes.size > 0
      ? ` script-src-attr 'unsafe-hashes' ${[...attrHashes].sort().join(" ")};`
      : ` script-src-attr 'none';`;

  let updated = headers.replace(
    scriptSrcRe,
    `${scriptSrcDirective}${scriptSrcAttrDirective}`,
  );

  const styleSrcRe = /style-src\s+'self'\s+'unsafe-inline'([^;]*);/;
  const styleMatch = styleSrcRe.exec(updated);
  if (!styleMatch) {
    throw new Error(
      `csp-script-hashes: expected "style-src 'self' 'unsafe-inline'...;" directive in dist/_headers`,
    );
  }
  const extraStyleHosts = styleMatch[1].trim();
  const styleSrcDirective = `style-src 'self'${extraStyleHosts ? ` ${extraStyleHosts}` : ""};`;
  const styleElemParts = ["style-src-elem 'self'", ...[...styleHashes].sort()];
  if (extraStyleHosts) {
    styleElemParts.push(extraStyleHosts);
  }
  const styleSrcElemDirective = ` ${styleElemParts.join(" ")};`;
  const styleSrcAttrDirective = ` style-src-attr 'unsafe-inline';`;

  updated = updated.replace(
    styleSrcRe,
    `${styleSrcDirective}${styleSrcElemDirective}${styleSrcAttrDirective}`,
  );

  if (updated === headers) {
    throw new Error("csp-script-hashes: CSP header was not modified");
  }
  const cspLine = updated
    .split(/\r?\n/)
    .find(
      (line) =>
        /^\s*Content-Security-Policy:/i.test(line) &&
        line.includes("script-src"),
    );
  if (!cspLine) {
    throw new Error(
      "csp-script-hashes: Content-Security-Policy line missing after rewrite",
    );
  }
  if (/script-src[^;]*'unsafe-inline'/.test(cspLine)) {
    throw new Error(
      "csp-script-hashes: resulting script-src still contains 'unsafe-inline'",
    );
  }
  if (/style-src(?:-elem)?\s[^;]*'unsafe-inline'/.test(cspLine)) {
    throw new Error(
      "csp-script-hashes: resulting style-src/style-src-elem still contains 'unsafe-inline'",
    );
  }
  if (cspLine.length > MAX_CSP_LINE_LENGTH) {
    throw new Error(
      `csp-script-hashes: Content-Security-Policy line length (${cspLine.length}) exceeds safe Cloudflare Pages limit (${MAX_CSP_LINE_LENGTH})`,
    );
  }

  return updated;
}

async function* walkHtml(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkHtml(p);
    else if (entry.name.endsWith(".html")) yield p;
  }
}

async function runCli() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(__dirname, "..", "dist");
  const headersFile = path.join(distDir, "_headers");

  const scriptHashes = new Set();
  const attrHashes = new Set();
  const styleHashes = new Set();
  let htmlCount = 0;

  for await (const file of walkHtml(distDir)) {
    htmlCount++;
    const html = await fs.readFile(file, "utf8");
    const extracted = extractScriptHashes(html);
    for (const h of extracted.scriptHashes) scriptHashes.add(h);
    for (const h of extracted.attrHashes) attrHashes.add(h);
    for (const h of extracted.styleHashes) styleHashes.add(h);
  }

  const headers = await fs.readFile(headersFile, "utf8");
  const updated = rewriteHeadersCsp(
    headers,
    scriptHashes,
    attrHashes,
    styleHashes,
  );
  await fs.writeFile(headersFile, updated, "utf8");

  console.log(
    `csp-script-hashes: scanned ${htmlCount} html files -> ` +
      `${scriptHashes.size} inline script hashes, ${attrHashes.size} handler hashes, ` +
      `${styleHashes.size} inline style hashes`,
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await runCli();
}
