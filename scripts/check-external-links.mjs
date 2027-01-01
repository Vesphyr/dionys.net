#!/usr/bin/env node
/**
 * Weekly health check (non-deploying):
 *   1. Checks public/.well-known/security.txt Expires date (>30 days remaining).
 *   2. Checks every external HTTP(S) URL in src/content/posts/*.md:
 *      - For Bilibili video URLs (BV...), queries api.bilibili.com view API to
 *        catch deleted/404 videos even when the HTML page returns HTTP 200.
 *      - For other URLs, performs HEAD with GET fallback.
 *
 * Exits 1 only when security.txt is expired/missing or expiring within 30 days.
 * External link issues are reported as GitHub Actions annotations/warnings
 * (so transient third-party bot blocks like JSTOR 403 don't spam false failures).
 */
import fs from "node:fs";
import path from "node:path";

const SECURITY_TXT = path.resolve("public/.well-known/security.txt");
const POSTS_DIR = path.resolve("src/content/posts");
const WARN_DAYS = 30;
const UA =
  "Mozilla/5.0 (compatible; dionys-link-check/1.0; +https://dionys.net/)";

function checkSecurityTxt() {
  if (!fs.existsSync(SECURITY_TXT)) {
    console.error("::error::Missing public/.well-known/security.txt");
    return false;
  }
  const content = fs.readFileSync(SECURITY_TXT, "utf8");
  const match = content.match(/^Expires:\s*(.+)$/m);
  if (!match) {
    console.error("::error::security.txt missing Expires field");
    return false;
  }
  const expiresMs = Date.parse(match[1].trim());
  if (Number.isNaN(expiresMs)) {
    console.error(`::error::Invalid security.txt Expires value: ${match[1]}`);
    return false;
  }
  const daysLeft = (expiresMs - Date.now()) / (1000 * 60 * 60 * 24);
  console.log(
    `[security.txt] Expires=${match[1].trim()} (${daysLeft.toFixed(0)} days left)`,
  );
  if (daysLeft < WARN_DAYS) {
    console.error(
      `::error::security.txt expires in ${daysLeft.toFixed(0)} days (< ${WARN_DAYS}d threshold)`,
    );
    return false;
  }
  return true;
}

function collectExternalUrls() {
  const urlMap = new Map();
  if (!fs.existsSync(POSTS_DIR)) return urlMap;
  for (const name of fs.readdirSync(POSTS_DIR).sort()) {
    if (!name.endsWith(".md")) continue;
    const text = fs.readFileSync(path.join(POSTS_DIR, name), "utf8");
    const matches = text.match(/https?:\/\/[^\s)"'>]+/g) ?? [];
    for (const url of matches) {
      const clean = url.replace(/[.,;]+$/, "");
      if (clean.startsWith("https://dionys.net")) continue;
      if (!urlMap.has(clean)) urlMap.set(clean, new Set());
      urlMap.get(clean).add(name);
    }
  }
  return urlMap;
}

async function checkBilibili(bvid) {
  const apiUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`;
  const res = await fetch(apiUrl, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return { ok: false, detail: `API HTTP ${res.status}` };
  const data = await res.json();
  if (data.code === 0) {
    return { ok: true, detail: `code=0 (${data.data?.title ?? "ok"})` };
  }
  return { ok: false, detail: `code=${data.code} (${data.message ?? "error"})` };
}

async function checkHttpUrl(url) {
  const bvMatch = url.match(/bilibili\.com\/video\/(BV[A-Za-z0-9]+)/);
  if (bvMatch) {
    return checkBilibili(bvMatch[1]);
  }
  let res = await fetch(url, {
    method: "HEAD",
    redirect: "follow",
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);

  if (!res || res.status === 405 || res.status === 403 || res.status === 400) {
    res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10000),
    });
  }
  const ok = res.status >= 200 && res.status < 400;
  return { ok, detail: `HTTP ${res.status}` };
}

async function main() {
  const secOk = checkSecurityTxt();
  const urlMap = collectExternalUrls();
  console.log(`\nChecking ${urlMap.size} unique external URL(s) in posts...`);
  let warnCount = 0;
  for (const [url, files] of urlMap.entries()) {
    const sources = [...files].join(", ");
    try {
      const result = await checkHttpUrl(url);
      if (result.ok) {
        console.log(`  OK    ${url} -> ${result.detail}`);
      } else {
        warnCount += 1;
        console.log(
          `::warning::Broken/unavailable external link (${result.detail}): ${url} (in ${sources})`,
        );
      }
    } catch (err) {
      warnCount += 1;
      console.log(
        `::warning::Fetch error (${err?.message ?? err}): ${url} (in ${sources})`,
      );
    }
  }
  console.log(
    `\nSummary: security.txt=${secOk ? "OK" : "FAIL"}, external warnings=${warnCount}`,
  );
  if (!secOk) {
    process.exit(1);
  }
}

await main();
