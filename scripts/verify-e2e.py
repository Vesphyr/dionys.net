#!/usr/bin/env python3
"""End-to-end Playwright verification suite for dionys.net.

Serves dist/ locally via Python ThreadingHTTPServer and verifies layout,
accessibility touch targets, CLS guards, TOC jumps & mobile drawer, archive
search, Fancybox single-dialog, lazy MusicPlayer CSS/focus, View Transitions
music state preservation, smart Canvas 2D idle sleep, and theme/tower rules.
"""

from __future__ import annotations

import functools
import json
import os
import shutil
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
ROUTES = [
    "/",
    "/archive/",
    "/albums/",
    "/albums/guangzhou-2026/",
    "/albums/daocheng-yading/",
    "/albums/jingdezhen-trip/",
    "/about/",
    "/posts/trader-manual-01-price-action/",
    "/posts/trader-manual-02-volume-wyckoff/",
    "/posts/trader-manual-03-indicators/",
    "/posts/trader-manual-04-psychology/",
    "/posts/trader-manual-05-risk-system/",
    "/404.html",
]


def load_local_csp_header() -> str | None:
    headers_path = DIST_DIR / "_headers"
    if not headers_path.exists():
        return None
    current_path: str | None = None
    for line in headers_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line[0].isspace():
            current_path = line.strip()
            continue
        stripped = line.strip()
        if (
            current_path == "/*"
            and stripped.lower().startswith("content-security-policy:")
        ):
            value = stripped.split(":", 1)[1].strip()
            value = value.replace("; upgrade-insecure-requests", "").replace(
                "upgrade-insecure-requests", ""
            )
            return value.strip().rstrip(";")
    return None


class QuietHandler(SimpleHTTPRequestHandler):
    csp_header: str | None = None

    def end_headers(self) -> None:
        if self.csp_header:
            self.send_header("Content-Security-Policy", self.csp_header)
        super().end_headers()

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        pass


def start_server() -> tuple[ThreadingHTTPServer, int]:
    QuietHandler.csp_header = load_local_csp_header()
    handler = functools.partial(QuietHandler, directory=str(DIST_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def find_chrome_executable() -> str | None:
    env_chrome = os.environ.get("PLAYWRIGHT_CHROME_PATH")
    if env_chrome:
        return env_chrome
    for candidate in ("google-chrome", "chromium", "chromium-browser"):
        found = shutil.which(candidate)
        if found:
            return found
    return None


def assert_true(cond: bool, msg: str, failures: list[str]) -> None:
    if not cond:
        failures.append(msg)


def check_no_scrim_in_dist(failures: list[str]) -> None:
    css_files = list((DIST_DIR / "assets").glob("*.css"))
    for css_file in css_files:
        text = css_file.read_text(encoding="utf-8", errors="ignore")
        if "editorial-scrim" in text:
            failures.append(f"Found forbidden editorial-scrim in {css_file.name}")

    sec_txt = DIST_DIR / ".well-known" / "security.txt"
    assert_true(sec_txt.exists(), "Missing dist/.well-known/security.txt", failures)

    sitemap = DIST_DIR / "sitemap-0.xml"
    if not sitemap.exists():
        failures.append("Missing dist/sitemap-0.xml")
    else:
        sm_text = sitemap.read_text(encoding="utf-8", errors="ignore")
        assert_true("<lastmod>" in sm_text, "sitemap-0.xml missing <lastmod>", failures)
        assert_true(
            "<image:image>" in sm_text,
            "sitemap-0.xml missing <image:image>",
            failures,
        )
        assert_true(
            "<changefreq>" not in sm_text and "<priority>" not in sm_text,
            "sitemap-0.xml still contains ignored <changefreq>/<priority>",
            failures,
        )


def run_route_matrix(
    browser: Any, base_url: str, failures: list[str]
) -> tuple[list[str], list[str], list[str]]:
    console_errors: list[str] = []
    page_errors: list[str] = []
    bad_requests: list[str] = []

    viewports = [(1440, 900), (390, 844), (320, 640)]
    for width, height in viewports:
        ctx = browser.new_context(viewport={"width": width, "height": height})
        page = ctx.new_page()
        page.on(
            "console",
            lambda msg, vp=f"{width}x{height}": (
                console_errors.append(f"[{vp}] {msg.text}")
                if msg.type == "error"
                else None
            ),
        )
        page.on(
            "pageerror",
            lambda err, vp=f"{width}x{height}": page_errors.append(f"[{vp}] {err}"),
        )
        page.on(
            "response",
            lambda res, vp=f"{width}x{height}": (
                bad_requests.append(f"[{vp}] {res.status} {res.url}")
                if res.url.startswith(base_url) and res.status >= 400
                else None
            ),
        )

        for route in ROUTES:
            # Skip external third-party assets (giscus, cloudflare insights)
            page.goto(f"{base_url}{route}", wait_until="domcontentloaded")
            page.wait_for_timeout(120)
            metrics = page.evaluate(
                """(checkTargets) => {
                    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
                    const small = [];
                    if (checkTargets) {
                        const els = document.querySelectorAll('a, button, summary, input, select, [role="button"]');
                        for (const el of els) {
                            const style = getComputedStyle(el);
                            if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
                            if (el.getAttribute('aria-hidden') === 'true' && el.tabIndex === -1) continue;
                            const rect = el.getBoundingClientRect();
                            if (rect.width === 0 || rect.height === 0) continue;
                            if (rect.width < 43.5 || rect.height < 43.5) {
                                small.push({
                                    tag: el.tagName.toLowerCase(),
                                    text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 24),
                                    w: Math.round(rect.width),
                                    h: Math.round(rect.height),
                                });
                            }
                        }
                    }
                    return { overflow, small };
                }""",
                width <= 390,
            )
            assert_true(
                not metrics["overflow"],
                f"[{width}x{height}] horizontal overflow on {route}",
                failures,
            )
            if width <= 390 and metrics["small"]:
                failures.append(
                    f"[{width}x{height}] small touch targets on {route}: {metrics['small'][:5]}"
                )
        ctx.close()

    return console_errors, page_errors, bad_requests


def wait_scroll_settle(page: Page, ms: int = 1200) -> None:
    page.wait_for_timeout(ms)


def run_functional_checks(browser: Any, base_url: str, failures: list[str]) -> None:
    # 1. Desktop checks: CLS, TOC, Fancybox, lazy MusicPlayer, VT data-music-playing, /about/ opacity, theme toggle
    d_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = d_ctx.new_page()
    page.goto(f"{base_url}/posts/trader-manual-01-price-action/", wait_until="domcontentloaded")
    page.wait_for_timeout(400)

    # Cold load must not eagerly load MusicPlayer CSS before any interaction
    cold_music_css = page.evaluate(
        """() => Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
            .map((l) => l.getAttribute('href') || '')
            .filter((h) => h.includes('MusicPlayer'))"""
    )
    assert_true(
        len(cold_music_css) == 0,
        f"Expected 0 eager MusicPlayer CSS links, got {cold_music_css}",
        failures,
    )

    chart_info = page.evaluate(
        """() => {
            const img = Array.from(document.querySelectorAll('.custom-md img'))
                .find((el) => (el.getAttribute('src') || '').includes('chart13'));
            if (!img) return null;
            const attrW = Number(img.getAttribute('width') || 0);
            const attrH = Number(img.getAttribute('height') || 0);
            const hasAr = (img.getAttribute('style') || '').includes('--img-ar:');
            img.scrollIntoView({ behavior: 'instant', block: 'center' });
            const hAfter = Math.round(img.getBoundingClientRect().height);
            window.scrollTo({ top: 0, behavior: 'instant' });
            return { attrW, attrH, hasAr, hAfter };
        }"""
    )
    assert_true(
        chart_info is not None
        and chart_info["attrW"] > 0
        and chart_info["attrH"] > 0
        and chart_info["hasAr"]
        and chart_info["hAfter"] > 100,
        f"Desktop chart13 CLS/size check failed: {chart_info}",
        failures,
    )
    page.wait_for_timeout(150)

    # Expand desktop TOC if collapsed
    expand_btn = page.locator("#toc-expand-btn")
    if expand_btn.is_visible():
        expand_btn.click()
        page.wait_for_timeout(200)
    toc_style = page.evaluate(
        """() => {
            const item = document.querySelector('.card-toc-item');
            const sidebar = document.getElementById('left-sidebar-column');
            return {
                itemFontSize: item ? getComputedStyle(item).fontSize : null,
                itemOpacity: item ? getComputedStyle(item).opacity : null,
                sidebarOpacity: sidebar ? getComputedStyle(sidebar).opacity : null,
            };
        }"""
    )
    assert_true(
        toc_style["itemFontSize"] == "16px",
        f"Desktop TOC fontSize expected 16px, got {toc_style['itemFontSize']}",
        failures,
    )
    assert_true(
        toc_style["itemOpacity"] == "1" and toc_style["sidebarOpacity"] == "1",
        f"Desktop TOC opacity expected 1, got {toc_style}",
        failures,
    )

    # Click a TOC item further down the article
    toc_jump = page.evaluate(
        """() => {
            const items = Array.from(document.querySelectorAll('.card-toc-item'));
            const target = items[Math.min(2, items.length - 1)];
            if (!target) return null;
            const id = target.getAttribute('data-heading-id');
            target.click();
            return id;
        }"""
    )
    wait_scroll_settle(page, 1600)
    if toc_jump:
        heading_top = page.evaluate(
            "(id) => { const el = document.getElementById(id); return el ? Math.round(el.getBoundingClientRect().top) : null; }",
            toc_jump,
        )
        assert_true(
            heading_top is not None and abs(heading_top - 88) <= 3,
            f"Desktop TOC jump expected headingTop 88±3, got {heading_top} for #{toc_jump}",
            failures,
        )

    # Deep TOC jump across skipped content-visibility: auto sections
    deep_jump = page.evaluate(
        """() => {
            const items = Array.from(document.querySelectorAll('.card-toc-item'));
            const target = items[Math.max(0, items.length - 5)];
            if (!target) return null;
            const id = target.getAttribute('data-heading-id');
            target.click();
            return id;
        }"""
    )
    if deep_jump:
        page.wait_for_function(
            """(id) => { const el = document.getElementById(id); return !!el && Math.abs(el.getBoundingClientRect().top - 88) <= 3; }""",
            arg=deep_jump,
            timeout=6000,
        )
        deep_top = page.evaluate(
            "(id) => { const el = document.getElementById(id); return el ? Math.round(el.getBoundingClientRect().top) : null; }",
            deep_jump,
        )
        assert_true(
            deep_top is not None and abs(deep_top - 88) <= 3,
            f"Desktop deep TOC jump expected headingTop 88±3, got {deep_top} for #{deep_jump}",
            failures,
        )

    # Fancybox single-dialog open & Escape close
    page.evaluate(
        """() => {
            const img = document.querySelector('.custom-md img');
            if (img) img.scrollIntoView({ behavior: 'instant', block: 'center' });
        }"""
    )
    page.wait_for_timeout(200)
    page.locator(".custom-md img").first.click()
    page.wait_for_timeout(600)
    fb_count = page.evaluate(
        '() => document.querySelectorAll("dialog.fancybox__dialog").length'
    )
    assert_true(
        fb_count == 1,
        f"Fancybox expected exactly 1 dialog, got {fb_count}",
        failures,
    )
    page.keyboard.press("Escape")
    try:
        page.wait_for_function(
            '() => document.querySelectorAll("dialog.fancybox__dialog[open]").length === 0',
            timeout=2500,
        )
        fb_after = 0
    except Exception:
        fb_after = page.evaluate(
            '() => document.querySelectorAll("dialog.fancybox__dialog[open]").length'
        )
    assert_true(
        fb_after == 0,
        f"Fancybox dialog did not close on Escape ({fb_after} open)",
        failures,
    )

    # First page click hydrates MusicPlayer silently in minimized mode; Enter on orb expands & focuses inside
    page.wait_for_timeout(400)
    pre_expand_state = page.evaluate(
        """() => {
            const expanded = document.querySelector('.expanded-player');
            const cssLoaded = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
                .some((l) => (l.getAttribute('href') || '').includes('MusicPlayer'));
            return {
                mounted: Boolean(expanded),
                isHidden: Boolean(expanded && expanded.classList.contains('is-hidden')),
                cssLoaded,
            };
        }"""
    )
    assert_true(
        pre_expand_state["mounted"]
        and pre_expand_state["isHidden"]
        and pre_expand_state["cssLoaded"],
        f"Silent click-to-hydrate MusicPlayer check failed: {pre_expand_state}",
        failures,
    )
    orb = page.locator(".music-player .orb-player")
    orb.focus()
    page.keyboard.press("Enter")
    page.wait_for_timeout(400)
    music_state = page.evaluate(
        """() => {
            const expanded = document.querySelector('.expanded-player');
            const title = document.querySelector('.expanded-player .song-title, .music-player .song-title');
            const cssLoaded = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
                .some((l) => (l.getAttribute('href') || '').includes('MusicPlayer'));
            return {
                mounted: Boolean(expanded),
                isOpen: Boolean(expanded && !expanded.classList.contains('is-hidden')),
                cssLoaded,
                focusInside: Boolean(expanded && expanded.contains(document.activeElement)),
                titleText: title ? title.textContent?.trim() : '',
            };
        }"""
    )
    assert_true(
        music_state["mounted"]
        and music_state["isOpen"]
        and music_state["cssLoaded"]
        and music_state["focusInside"],
        f"Lazy MusicPlayer expand/focus check failed: {music_state}",
        failures,
    )

    # View Transitions preserves data-music-playing="true"
    page.evaluate(
        '() => document.documentElement.setAttribute("data-music-playing", "true")'
    )
    page.locator('#navbar a[href="/about/"]').first.click()
    page.wait_for_url("**/about/", timeout=5000)
    page.wait_for_timeout(400)
    vt_playing = page.evaluate(
        '() => document.documentElement.getAttribute("data-music-playing")'
    )
    assert_true(
        vt_playing == "true",
        f"View Transitions dropped data-music-playing: {vt_playing}",
        failures,
    )
    vt_music_css = page.evaluate(
        """() => {
            const cssLoaded = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
                .some((l) => (l.getAttribute('href') || '').includes('MusicPlayer'));
            const np = document.querySelector('.orb-now-playing');
            return {
                cssLoaded,
                npPosition: np ? getComputedStyle(np).position : null,
            };
        }"""
    )
    assert_true(
        vt_music_css["cssLoaded"]
        and vt_music_css["npPosition"] in (None, "absolute"),
        f"View Transitions stripped MusicPlayer CSS: {vt_music_css}",
        failures,
    )
    about_opacity = page.evaluate(
        """() => {
            const c = document.getElementById('bg-gold-dust');
            return c ? getComputedStyle(c).opacity : null;
        }"""
    )
    assert_true(
        about_opacity == "0.46",
        f"Desktop /about/ night tower opacity expected 0.46, got {about_opacity}",
        failures,
    )

    # Theme toggle night -> day -> night
    before_theme = page.evaluate(
        '() => document.documentElement.getAttribute("data-theme")'
    )
    page.locator("#theme-toggle-btn").first.click()
    page.wait_for_timeout(700)
    after_theme = page.evaluate(
        '() => document.documentElement.getAttribute("data-theme")'
    )
    assert_true(
        before_theme != after_theme and after_theme in ("day", "night"),
        f"Theme toggle failed: {before_theme} -> {after_theme}",
        failures,
    )
    if after_theme == "day":
        about_day_opacity = page.evaluate(
            """() => {
                const c = document.getElementById('bg-gold-dust');
                return c ? getComputedStyle(c).opacity : null;
            }"""
        )
        assert_true(
            about_day_opacity is not None
            and abs(float(about_day_opacity) - 0.25) <= 0.005,
            f"Desktop /about/ day tower opacity expected 0.25, got {about_day_opacity}",
            failures,
        )

    # View Transitions to /albums/ and verify opaque hard-edge caption plate
    page.locator('#navbar a[href="/albums/"]').first.click()
    page.wait_for_url("**/albums/", timeout=5000)
    page.wait_for_timeout(350)
    caption_bg = page.evaluate(
        """() => {
            const el = document.querySelector('.album-card-caption');
            return el ? getComputedStyle(el).backgroundColor : null;
        }"""
    )
    assert_true(
        bool(caption_bg)
        and caption_bg != "transparent"
        and caption_bg.startswith("rgb("),
        f"/albums/ .album-card-caption expected opaque background, got {caption_bg}",
        failures,
    )

    # /archive/ search
    page.goto(f"{base_url}/archive/", wait_until="domcontentloaded")
    page.wait_for_timeout(300)
    total_posts = page.evaluate(
        '() => document.querySelectorAll("[data-archive-post]:not(.hidden)").length'
    )
    search_input = page.locator("[data-archive-search-input]")
    search_input.fill("交易")
    page.wait_for_timeout(150)
    filtered = page.evaluate(
        """() => ({
            visible: document.querySelectorAll('[data-archive-post]:not(.hidden)').length,
            hasQ: new URL(window.location.href).searchParams.get('q'),
            clearVisible: !document.querySelector('[data-archive-search-clear]')?.classList.contains('hidden'),
        })"""
    )
    assert_true(
        0 < filtered["visible"] < total_posts
        and filtered["hasQ"] == "交易"
        and filtered["clearVisible"],
        f"Archive search filter failed: total={total_posts}, filtered={filtered}",
        failures,
    )
    search_input.fill("不存在的关键词xyz999")
    page.wait_for_timeout(100)
    empty_visible = page.evaluate(
        '() => !document.querySelector("[data-archive-empty]")?.classList.contains("hidden")'
    )
    assert_true(empty_visible, "Archive empty state did not show", failures)
    page.locator("[data-archive-search-clear]").click()
    page.wait_for_timeout(100)
    reset_state = page.evaluate(
        """() => ({
            visible: document.querySelectorAll('[data-archive-post]:not(.hidden)').length,
            hasQ: new URL(window.location.href).searchParams.has('q'),
        })"""
    )
    assert_true(
        reset_state["visible"] == total_posts and not reset_state["hasQ"],
        f"Archive search clear failed: {reset_state} (expected {total_posts})",
        failures,
    )
    page.goto(
        f"{base_url}/archive/?category={page.evaluate('encodeURIComponent(\"交易笔记\")')}",
        wait_until="domcontentloaded",
    )
    page.wait_for_timeout(200)
    cat_total = page.evaluate(
        '() => document.querySelectorAll("[data-archive-post]:not(.hidden)").length'
    )
    page.locator("[data-archive-search-input]").fill("手册")
    page.wait_for_timeout(150)
    combo_visible = page.evaluate(
        '() => document.querySelectorAll("[data-archive-post]:not(.hidden)").length'
    )
    assert_true(
        cat_total == 5 and combo_visible == 5,
        f"Archive category+search combo failed: cat_total={cat_total}, combo={combo_visible}",
        failures,
    )
    d_ctx.close()

    # 2. Mobile checks: chart13 CLS, tower opacity, canvas idle sleep & wake, inline + floating TOC
    m_ctx = browser.new_context(viewport={"width": 390, "height": 844})
    mpage = m_ctx.new_page()
    mpage.goto(f"{base_url}/posts/trader-manual-01-price-action/", wait_until="domcontentloaded")
    mpage.wait_for_timeout(400)

    mobile_chart_info = mpage.evaluate(
        """() => {
            const img = Array.from(document.querySelectorAll('.custom-md img'))
                .find((el) => (el.getAttribute('src') || '').includes('chart13'));
            if (!img) return null;
            const attrW = Number(img.getAttribute('width') || 0);
            const attrH = Number(img.getAttribute('height') || 0);
            const hasAr = (img.getAttribute('style') || '').includes('--img-ar:');
            img.scrollIntoView({ behavior: 'instant', block: 'center' });
            const hAfter = Math.round(img.getBoundingClientRect().height);
            window.scrollTo({ top: 0, behavior: 'instant' });
            return { attrW, attrH, hasAr, hAfter };
        }"""
    )
    assert_true(
        mobile_chart_info is not None
        and mobile_chart_info["attrW"] > 0
        and mobile_chart_info["attrH"] > 0
        and mobile_chart_info["hasAr"]
        and mobile_chart_info["hAfter"] > 100,
        f"Mobile chart13 CLS/size check failed: {mobile_chart_info}",
        failures,
    )

    mobile_post_opacity = mpage.evaluate(
        '() => { const c = document.getElementById("bg-gold-dust"); return c ? getComputedStyle(c).opacity : null; }'
    )
    assert_true(
        mobile_post_opacity == "0.34",
        f"Mobile post tower opacity expected 0.34, got {mobile_post_opacity}",
        failures,
    )

    # Smart idle sleep check on mobile reading page (music paused)
    mpage.wait_for_timeout(2400)
    bg_idle_1 = mpage.evaluate(
        '() => document.getElementById("bg-gold-dust")?.dataset.bgState'
    )
    assert_true(
        bg_idle_1 == "idle",
        f"Mobile canvas expected data-bg-state='idle' after settle, got {bg_idle_1}",
        failures,
    )

    # Mobile inline TOC jump closes <details> and lands at 88±3
    mpage.locator(".mobile-toc summary").click()
    mpage.wait_for_timeout(150)
    inline_id = mpage.evaluate(
        """() => {
            const links = Array.from(document.querySelectorAll('a[data-mobile-toc-link]'));
            const target = links[Math.min(2, links.length - 1)];
            if (!target) return null;
            const href = target.getAttribute('href') || '';
            target.click();
            return href.replace(/^#/, '');
        }"""
    )
    wait_scroll_settle(mpage, 1600)
    inline_check = mpage.evaluate(
        """(id) => {
            const det = document.querySelector('.mobile-toc');
            const el = id ? document.getElementById(id) : null;
            return {
                open: det ? det.open : null,
                headingTop: el ? Math.round(el.getBoundingClientRect().top) : null,
            };
        }""",
        inline_id,
    )
    assert_true(
        inline_check["open"] is False
        and inline_check["headingTop"] is not None
        and abs(inline_check["headingTop"] - 88) <= 3,
        f"Mobile inline TOC jump failed: {inline_check}",
        failures,
    )

    # Scroll triggers wake -> running
    bg_after_scroll = mpage.evaluate(
        """() => {
            window.scrollBy({ top: 180, behavior: 'instant' });
            return document.getElementById('bg-gold-dust')?.dataset.bgState;
        }"""
    )
    mpage.wait_for_timeout(100)
    if bg_after_scroll != "running":
        bg_after_scroll = mpage.evaluate(
            '() => document.getElementById("bg-gold-dust")?.dataset.bgState'
        )
    assert_true(
        bg_after_scroll == "running",
        f"Mobile canvas expected wake to 'running' on scroll, got {bg_after_scroll}",
        failures,
    )
    mpage.wait_for_timeout(2400)
    bg_idle_2 = mpage.evaluate(
        '() => document.getElementById("bg-gold-dust")?.dataset.bgState'
    )
    assert_true(
        bg_idle_2 == "idle",
        f"Mobile canvas expected return to 'idle' after scroll settle, got {bg_idle_2}",
        failures,
    )

    # Mobile floating TOC button & drawer (non-overlapping with BackToTop and MusicPlayer)
    fab_check = mpage.evaluate(
        """() => {
            const fab = document.getElementById('mobile-toc-fab');
            const btt = document.getElementById('back-to-top-btn');
            const mp = document.querySelector('.music-player');
            if (!fab || !btt || !mp) return { ok: false, reason: 'missing element' };
            const fr = fab.getBoundingClientRect();
            const br = btt.getBoundingClientRect();
            const mr = mp.getBoundingClientRect();
            const overlaps = (a, b) =>
                !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
            return {
                ok: true,
                hidden: fab.classList.contains('is-hidden'),
                overlapBtt: overlaps(fr, br),
                overlapMp: overlaps(fr, mr),
                w: Math.round(fr.width),
                h: Math.round(fr.height),
            };
        }"""
    )
    assert_true(
        fab_check.get("ok")
        and not fab_check.get("hidden")
        and not fab_check.get("overlapBtt")
        and not fab_check.get("overlapMp")
        and fab_check.get("w", 0) >= 44
        and fab_check.get("h", 0) >= 44,
        f"Mobile TOC FAB check failed: {fab_check}",
        failures,
    )

    mpage.locator("#mobile-toc-fab").click()
    mpage.wait_for_timeout(200)
    drawer_info = mpage.evaluate(
        """() => {
            const drawer = document.getElementById('mobile-toc-drawer');
            const link = drawer?.querySelector('.mobile-toc-drawer-link');
            const active = drawer?.querySelector('.mobile-toc-drawer-link.is-active');
            const btt = document.getElementById('back-to-top-btn');
            const mp = document.querySelector('.music-player');
            const topAt = (el) => {
                if (!el) return null;
                const r = el.getBoundingClientRect();
                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                return Boolean(drawer && hit && drawer.contains(hit));
            };
            return {
                open: drawer?.dataset.open === 'true' && !drawer.hidden,
                fontSize: link ? getComputedStyle(link).fontSize : null,
                opacity: link ? getComputedStyle(link).opacity : null,
                hasActive: Boolean(active),
                hasCloseSvg: Boolean(drawer?.querySelector('[data-mobile-toc-close] svg')),
                coversBtt: topAt(btt),
                coversMp: topAt(mp),
            };
        }"""
    )
    assert_true(
        drawer_info["open"]
        and drawer_info["fontSize"] == "16px"
        and drawer_info["opacity"] == "1"
        and drawer_info["hasActive"]
        and drawer_info["hasCloseSvg"]
        and drawer_info["coversBtt"]
        and drawer_info["coversMp"],
        f"Mobile TOC drawer open check failed: {drawer_info}",
        failures,
    )
    # Escape closes drawer
    mpage.keyboard.press("Escape")
    mpage.wait_for_timeout(150)
    closed_ok = mpage.evaluate(
        '() => document.getElementById("mobile-toc-drawer")?.hidden === true'
    )
    assert_true(closed_ok, "Mobile TOC drawer did not close on Escape", failures)

    # Re-open and jump to a heading
    mpage.locator("#mobile-toc-fab").click()
    mpage.wait_for_timeout(150)
    drawer_target_id = mpage.evaluate(
        """() => {
            const links = Array.from(document.querySelectorAll('a[data-mobile-drawer-toc-link]'));
            const target = links[Math.min(4, links.length - 1)];
            if (!target) return null;
            const id = target.getAttribute('data-heading-id');
            target.click();
            return id;
        }"""
    )
    wait_scroll_settle(mpage, 1600)
    drawer_top = mpage.evaluate(
        "(id) => { const el = document.getElementById(id); return el ? Math.round(el.getBoundingClientRect().top) : null; }",
        drawer_target_id,
    )
    assert_true(
        drawer_top is not None and abs(drawer_top - 88) <= 3,
        f"Mobile TOC drawer jump expected 88±3, got {drawer_top} for #{drawer_target_id}",
        failures,
    )

    # Check FAB hides again at top of page
    mpage.evaluate('() => window.scrollTo({ top: 0, behavior: "instant" })')
    mpage.wait_for_timeout(150)
    fab_hidden_top = mpage.evaluate(
        '() => document.getElementById("mobile-toc-fab")?.classList.contains("is-hidden")'
    )
    assert_true(
        fab_hidden_top is True,
        "Mobile TOC FAB should hide when scrolled back to top",
        failures,
    )

    # Mobile /about/ opacity
    mpage.goto(f"{base_url}/about/", wait_until="domcontentloaded")
    mpage.wait_for_timeout(200)
    mobile_about_opacity = mpage.evaluate(
        '() => { const c = document.getElementById("bg-gold-dust"); return c ? getComputedStyle(c).opacity : null; }'
    )
    assert_true(
        mobile_about_opacity == "0.34",
        f"Mobile /about/ tower opacity expected 0.34, got {mobile_about_opacity}",
        failures,
    )
    m_ctx.close()


def check_og_assets(failures: list[str]) -> None:
    expected_pngs = [
        "site.png",
        "about.png",
        "archive.png",
        "albums.png",
        "post-trader-manual-01-price-action.png",
        "post-trader-manual-02-volume-wyckoff.png",
        "post-trader-manual-03-indicators.png",
        "post-trader-manual-04-psychology.png",
        "post-trader-manual-05-risk-system.png",
        "post-elaina.png",
        "album-daocheng-yading.png",
        "album-jingdezhen-trip.png",
    ]
    for name in expected_pngs:
        png = DIST_DIR / "og" / name
        assert_true(
            png.exists() and png.stat().st_size > 10_000,
            f"Missing or empty dist/og/{name}",
            failures,
        )

    html_expectations = [
        ("index.html", "/og/site.png?v="),
        ("albums/index.html", "/og/albums.png?v="),
        ("posts/trader-manual-01-price-action/index.html", "/og/post-trader-manual-01-price-action.png?v="),
        ("posts/trader-manual-02-volume-wyckoff/index.html", "/og/post-trader-manual-02-volume-wyckoff.png?v="),
        ("posts/trader-manual-03-indicators/index.html", "/og/post-trader-manual-03-indicators.png?v="),
        ("posts/trader-manual-04-psychology/index.html", "/og/post-trader-manual-04-psychology.png?v="),
        ("posts/trader-manual-05-risk-system/index.html", "/og/post-trader-manual-05-risk-system.png?v="),
        ("albums/daocheng-yading/index.html", "/og/album-daocheng-yading.png?v="),
    ]
    for rel_html, needle in html_expectations:
        html_path = DIST_DIR / rel_html
        if not html_path.exists():
            failures.append(f"Missing {rel_html} for OG check")
            continue
        text = html_path.read_text(encoding="utf-8", errors="ignore")
        assert_true(
            needle in text,
            f"{rel_html} missing expected og:image {needle}",
            failures,
        )
        assert_true(
            'property="og:image:width" content="1200"' in text
            and 'property="og:image:height" content="630"' in text,
            f"{rel_html} missing og:image:width=1200/height=630",
            failures,
        )


def run_footprint_and_links_checks(
    browser: Any, base_url: str, failures: list[str]
) -> None:
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()

    # 1. Interactive Footprint Map on /albums/
    page.goto(f"{base_url}/albums/", wait_until="domcontentloaded")
    page.wait_for_timeout(300)

    total_cards = page.locator(".album-card[data-album-id]:visible").count()
    assert_true(
        total_cards == 13,
        f"Expected 13 visible album cards initially, got {total_cards}",
        failures,
    )

    page.locator('[data-footprint-filter][data-filter-value="江西"]').click()
    page.wait_for_timeout(150)
    jx_cards = page.locator(".album-card[data-album-id]:visible").count()
    assert_true(
        jx_cards == 2,
        f"Expected 2 visible album cards after filtering 江西, got {jx_cards}",
        failures,
    )

    page.locator('[data-footprint-filter][data-filter-value="yunnan-sichuan-2026"]').click()
    page.wait_for_timeout(150)
    yc_cards = page.locator(".album-card[data-album-id]:visible").count()
    assert_true(
        yc_cards == 9,
        f"Expected 9 visible album cards after filtering 2026 滇川行, got {yc_cards}",
        failures,
    )

    page.locator('[data-map-node="daocheng-yading"]').click()
    page.wait_for_timeout(150)
    inspector_title = (page.locator("[data-stop-title]").text_content() or "").strip()
    inspector_album_href = page.locator("[data-stop-album-link]").get_attribute("href") or ""
    post_link_hidden = page.locator("[data-stop-post-link]").is_hidden()
    assert_true(
        "稻城亚丁" in inspector_title
        and inspector_album_href == "/albums/daocheng-yading/"
        and post_link_hidden is True,
        f"Footprint node selection mismatch: title={inspector_title}, album={inspector_album_href}, postHidden={post_link_hidden}",
        failures,
    )

    page.locator('[data-footprint-filter][data-filter-value="all"]').click()
    page.wait_for_timeout(150)
    restored_cards = page.locator(".album-card[data-album-id]:visible").count()
    assert_true(
        restored_cards == 13,
        f"Expected 13 visible album cards after resetting filter, got {restored_cards}",
        failures,
    )

    # 2. Album detail migrated notes + journey prev/next links
    page.goto(f"{base_url}/albums/daocheng-yading/", wait_until="domcontentloaded")
    page.wait_for_timeout(250)
    notes_text = page.locator(".album-notes").text_content() or ""
    assert_true(
        "不小心打到黑车" in notes_text and "稻城亚丁海拔很高" in notes_text,
        "Expected migrated travel notes on /albums/daocheng-yading/",
        failures,
    )
    assert_true(
        page.locator(".album-post-cta").count() == 0,
        "Did not expect stale .album-post-cta after deleting travelogue posts",
        failures,
    )
    journey_hrefs = page.eval_on_selector_all(
        ".journey-stop-nav a.journey-nav-card",
        "els => els.map(el => el.getAttribute('href'))",
    )
    assert_true(
        "/albums/shangri-la-highlights/" in journey_hrefs
        and "/albums/chengdu-2026/" in journey_hrefs,
        f"Unexpected journey prev/next links on daocheng-yading: {journey_hrefs}",
        failures,
    )

    # 3. Jingdezhen migrated intro + full visible photo descriptions
    page.goto(f"{base_url}/albums/jingdezhen-trip/", wait_until="domcontentloaded")
    page.wait_for_timeout(250)
    jdz_text = page.locator("#main-content .card-base").first.text_content() or ""
    assert_true(
        "景德镇手工瓷业遗存" in jdz_text
        and "御窑博物馆的建筑本体很有特色" in jdz_text
        and "老国营宇宙瓷厂改建而成" in jdz_text
        and "无语佛" in jdz_text,
        "Expected full migrated Jingdezhen text on /albums/jingdezhen-trip/",
        failures,
    )
    ctx.close()


def check_font_display_swap(failures: list[str]) -> None:
    index_html = DIST_DIR / "index.html"
    if not index_html.exists():
        failures.append("Missing dist/index.html for font-display check")
        return
    html = index_html.read_text(encoding="utf-8", errors="ignore")
    if "font-display:optional" in html or "font-display: optional" in html:
        failures.append(
            "Found font-display: optional in dist/index.html; all Zhuque/Crimson slices must use swap to avoid mixed fallback fonts"
        )


def main() -> int:
    if not DIST_DIR.exists():
        print(f"verify-e2e: dist directory not found: {DIST_DIR}", file=sys.stderr)
        return 1

    server, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    failures: list[str] = []
    console_errors: list[str] = []
    page_errors: list[str] = []
    bad_requests: list[str] = []

    try:
        check_no_scrim_in_dist(failures)
        check_og_assets(failures)
        check_font_display_swap(failures)
        chrome = find_chrome_executable()
        with sync_playwright() as p:
            browser = (
                p.chromium.launch(executable_path=chrome)
                if chrome
                else p.chromium.launch()
            )
            console_errors, page_errors, bad_requests = run_route_matrix(
                browser, base_url, failures
            )
            run_functional_checks(browser, base_url, failures)
            run_footprint_and_links_checks(browser, base_url, failures)
            browser.close()
    finally:
        server.shutdown()

    if console_errors:
        failures.append(f"Console errors: {console_errors[:5]}")
    if page_errors:
        failures.append(f"Page errors: {page_errors[:5]}")
    if bad_requests:
        failures.append(f"Failed local requests: {bad_requests[:5]}")

    report = {
        "ok": len(failures) == 0,
        "routesChecked": len(ROUTES),
        "consoleErrors": len(console_errors),
        "pageErrors": len(page_errors),
        "badRequests": len(bad_requests),
        "failures": failures,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
