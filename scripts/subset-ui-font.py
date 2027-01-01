#!/usr/bin/env python3
"""按全站渲染 HTML 实际用字，将「Zhuque Fangsong UI」拆分为互斥分片：

1. ZhuqueFangsong-Regular-UI.woff2（全站低优先级预加载，font-display: swap）
   覆盖首页、分页、归档、相册列表、404、播放清单与动态 UI 组件文案
   （含导航、归档标题、相册标题等全部列表页用字），排除 /about/、文章正文与相册详情页独有用字。
2. ZhuqueFangsong-Regular-Shared-*.woff2（不预加载，font-display: swap）
   按文档频率与归属页面聚类拆分：≥7 页高频字归入 Shared-Core，3–6 页中低频字按
   主归属页面聚合成 ≤90 字小分片（Shared-Mid-* / Shared-Low-*）。
3. ZhuqueFangsong-Regular-Content-*.woff2（不预加载，font-display: swap）
   双页共享 ≥20 字独立成片，其余按页面对顺序切分为 ≤60 字小分片（Content-Pair-Misc-*）；
   单页独有 ≥40 字独立成片，其余按 ≤80 字合并（Content-*），避免短文页为少数生僻字拉取整包。

所有 @font-face 共用 "Zhuque Fangsong UI" 家族名且 unicode-range 严格互斥，
字形与源字体 100% 一致，没有任何缺字或视觉降级。

依赖：fonttools + brotli（CI 中由 workflow 预先 pip install）。
"""

from __future__ import annotations

from collections import Counter
import html as html_lib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
SOURCE_TTF = ROOT / "fonts" / "ZhuqueFangsong-Regular.ttf"
PUBLIC_FONTS_DIR = ROOT / "public" / "assets" / "fonts"
DIST_FONTS_DIR = DIST_DIR / "assets" / "fonts"
UI_WOFF2 = PUBLIC_FONTS_DIR / "ZhuqueFangsong-Regular-UI.woff2"
TARGET_CSS = ROOT / "src" / "styles" / "generated-zhuque-ui-font.css"

PLAYLIST_JSON = ROOT / "functions" / "api" / "music" / "playlist.json"
CONFIG_TS = ROOT / "src" / "config.ts"
NAVBAR_TEXT_RE = re.compile(r'navbarTitle:\s*\{[\s\S]*?text:\s*"([^"]+)"')
UI_SHELL_DYNAMIC_FILES = [
    ROOT / "src" / "scripts" / "navbar" / "navbar-panels.ts",
    ROOT / "src" / "scripts" / "archive-panel.ts",
    ROOT / "src" / "components" / "ArchivePanel.astro",
    ROOT / "src" / "scripts" / "mobile-toc.ts",
    ROOT / "src" / "scripts" / "albums-footprint.ts",
    ROOT / "src" / "utils" / "footprint-map.ts",
]
INTERACTIVE_UI_FILES = [
    ROOT / "src" / "components" / "widget" / "MusicPlayer.svelte",
    ROOT / "src" / "components" / "widget" / "MusicMiniToggle.svelte",
    ROOT / "src" / "components" / "widget" / "MusicPlaylistDrawer.svelte",
    ROOT / "src" / "components" / "post" / "PostDetailLayout.astro",
]
CRIMSON_WEIGHTS = ("Medium", "SemiBold", "Bold", "Italic")
CRIMSON_BASE_SYMBOLS = {
    0x00A0,
    0x00A9,
    0x00B0,
    0x00B7,
    0x00D7,
    0x00F7,
    0x20AC,
    0x2122,
    0x2191,
    0x2193,
    0x2212,
}
CRIMSON_ALLOWED_EXTRA = set(range(0x00A0, 0x0100)) | {
    0x0131,
    0x0152,
    0x0153,
    0x02BB,
    0x02BC,
    0x02C6,
    0x02DA,
    0x02DC,
    0x0304,
    0x0308,
    0x0329,
    0x20AC,
    0x2122,
    0x2191,
    0x2193,
    0x2212,
    0x2215,
}
CRIMSON_EXCLUDED = {
    0x2018,
    0x2019,
    0x201A,
    0x201B,
    0x201C,
    0x201D,
    0x2013,
    0x2014,
    0x2015,
    0x2026,
}
EXTRA_UI_TEXT = (
    "昼版夜版切换至炭灰骨白海报未分类置顶数据表格浏览相册返回相册列表张照片段视频筛选搜索关键词清空结果关闭当前章节"
)
EXTRA_INTERACTIVE_TEXT = (
    "已复制复制失败评论区加载中暂时无法请检查网络或前往参与讨论已复制章节链接"
)

ESCAPE_RE = re.compile(r"\\u([0-9a-fA-F]{4})")
SCRIPT_RE = re.compile(r"<script\b[^>]*>[\s\S]*?</script>", re.IGNORECASE)
STYLE_RE = re.compile(r"<style\b[^>]*>[\s\S]*?</style>", re.IGNORECASE)
COMMENT_RE = re.compile(r"<!--[\s\S]*?-->")
TAG_RE = re.compile(r"<[^>]+>")
BLOCK_COMMENT_RE = re.compile(r"/\*[\s\S]*?\*/")
LINE_COMMENT_RE = re.compile(r"(?<!:)//[^\n]*")

# 渲染层可能出现、但未必以字面量存在的常用标点。
BASE_PUNCTUATION = (
    "2018-201D"  # ‘ ’ “ ”
    " 2013-2015"  # – — ―
    " 2025-2026"  # ‥ …
    " 00A9 00AE 2122"  # © ® ™
    " 00B0 2103"  # ° ℃
)


def extract_visible_html_text(raw_html: str) -> str:
    cleaned = SCRIPT_RE.sub(" ", raw_html)
    cleaned = STYLE_RE.sub(" ", cleaned)
    cleaned = COMMENT_RE.sub(" ", cleaned)
    cleaned = TAG_RE.sub(" ", cleaned)
    return html_lib.unescape(cleaned)


def decode_escapes(text: str) -> str:
    return ESCAPE_RE.sub(lambda m: chr(int(m.group(1), 16)), text)


def filter_printable(chars: set[str]) -> set[str]:
    return {c for c in chars if ord(c) >= 0x20 and c != "\ufffd"}


def collect_base_chars() -> set[str]:
    chars = {chr(c) for c in range(0x20, 0x7F)}
    for part in BASE_PUNCTUATION.split():
        if "-" in part:
            a, b = (int(x, 16) for x in part.split("-"))
            chars.update(chr(c) for c in range(a, b + 1))
        else:
            chars.add(chr(int(part, 16)))
    return chars


def _collect_chars_from_files(files: list[Path]) -> set[str]:
    chars: set[str] = set()
    for file_path in files:
        if not file_path.exists():
            continue
        raw = file_path.read_text(encoding="utf-8", errors="ignore")
        raw = COMMENT_RE.sub(" ", raw)
        raw = BLOCK_COMMENT_RE.sub(" ", raw)
        raw = LINE_COMMENT_RE.sub(" ", raw)
        raw = decode_escapes(raw)
        # 仅保留非 ASCII 字符（ASCII 已在 base 中完整包含）。
        chars.update(c for c in raw if ord(c) >= 0x80)
    return chars


def collect_dynamic_ui_chars() -> set[str]:
    chars: set[str] = set(EXTRA_UI_TEXT)
    chars.update(_collect_chars_from_files(UI_SHELL_DYNAMIC_FILES))
    return chars


def collect_interactive_ui_chars() -> set[str]:
    chars: set[str] = set(EXTRA_INTERACTIVE_TEXT)
    if PLAYLIST_JSON.exists():
        data = json.loads(PLAYLIST_JSON.read_text(encoding="utf-8"))
        chars.update(decode_escapes(json.dumps(data, ensure_ascii=False)))
    chars.update(_collect_chars_from_files(INTERACTIVE_UI_FILES))
    return chars


def is_content_only_page(rel_posix: str) -> bool:
    if rel_posix == "about/index.html":
        return True
    if rel_posix.startswith("posts/"):
        return True
    # 相册列表页 albums/index.html 属于 UI 壳；相册详情页 albums/<id>/index.html 归入 Content。
    if rel_posix.startswith("albums/") and rel_posix != "albums/index.html":
        return True
    return False


def _pack_owner_chunks(
    chars_set: set[str],
    owners_by_char: dict[str, list[str]],
    prefix: str,
    max_chars: int,
    min_tail_chars: int = 15,
) -> list[tuple[str, set[str]]]:
    if not chars_set:
        return []
    by_owner: dict[str, set[str]] = {}
    for ch in chars_set:
        primary_owner = sorted(owners_by_char[ch])[0]
        by_owner.setdefault(primary_owner, set()).add(ch)

    chunks: list[set[str]] = []
    for _owner, grp in sorted(by_owner.items(), key=lambda x: (-len(x[1]), x[0])):
        if chunks and len(chunks[-1] | grp) <= max_chars:
            chunks[-1].update(grp)
        else:
            chunks.append(set(grp))
    if len(chunks) >= 2 and len(chunks[-1]) < min_tail_chars:
        chunks[-2].update(chunks.pop())

    if len(chunks) == 1:
        return [(prefix, chunks[0])]
    return [(f"{prefix}-{idx}", grp) for idx, grp in enumerate(chunks, 1)]


def partition_content_buckets(
    rem_by_page: dict[str, set[str]],
    dedicated_min: int = 40,
    max_bucket_chars: int = 80,
    pair_dedicated_min: int = 20,
    pair_max_chars: int = 60,
    shared_min_df: int = 3,
    shared_core_df: int = 7,
    shared_max_chars: int = 90,
) -> list[tuple[str, set[str]]]:
    df: Counter[str] = Counter()
    owners_by_char: dict[str, list[str]] = {}
    for rel, chars in rem_by_page.items():
        for ch in chars:
            df[ch] += 1
            owners_by_char.setdefault(ch, []).append(rel)

    buckets: list[tuple[str, set[str]]] = []

    # 1. 高频共享字（≥shared_core_df 页）放入 Shared-Core；中低频共享字按归属页面聚合成小分片。
    shared_core = {ch for ch, count in df.items() if count >= shared_core_df}
    if shared_core:
        buckets.append(("Shared-Core", shared_core))

    shared_mid = {
        ch for ch, count in df.items() if 5 <= count < shared_core_df
    }
    shared_low = {
        ch for ch, count in df.items() if shared_min_df <= count < 5
    }
    buckets.extend(
        _pack_owner_chunks(shared_mid, owners_by_char, "Shared-Mid", shared_max_chars)
    )
    buckets.extend(
        _pack_owner_chunks(shared_low, owners_by_char, "Shared-Low", shared_max_chars)
    )

    # 2. 双页共享字：达到阈值独立成片，其余按页面对顺序切分为小分片。
    pair_groups: dict[tuple[str, ...], set[str]] = {}
    for ch, count in df.items():
        if count == 2:
            key = tuple(sorted(owners_by_char[ch]))
            pair_groups.setdefault(key, set()).add(ch)

    pair_idx = 1
    pair_misc_groups: list[tuple[tuple[str, ...], set[str]]] = []
    for pair_key, chars in sorted(
        pair_groups.items(), key=lambda item: (-len(item[1]), item[0])
    ):
        if len(chars) >= pair_dedicated_min:
            buckets.append((f"Content-Pair-{pair_idx}", set(chars)))
            pair_idx += 1
        else:
            pair_misc_groups.append((pair_key, chars))

    pair_chunks: list[set[str]] = []
    for _key, chars in sorted(pair_misc_groups, key=lambda item: item[0]):
        if pair_chunks and len(pair_chunks[-1] | chars) <= pair_max_chars:
            pair_chunks[-1].update(chars)
        else:
            pair_chunks.append(set(chars))
    if len(pair_chunks) >= 2 and len(pair_chunks[-1]) < 15:
        pair_chunks[-2].update(pair_chunks.pop())
    if len(pair_chunks) == 1:
        buckets.append(("Content-Pair-Misc", pair_chunks[0]))
    else:
        for i, grp in enumerate(pair_chunks, 1):
            buckets.append((f"Content-Pair-Misc-{i}", grp))

    # 3. 单页独有字：达到阈值独立成片，其余按 ≤max_bucket_chars 合并。
    uniques: list[tuple[str, set[str]]] = []
    for rel, chars in rem_by_page.items():
        unique = {ch for ch in chars if df[ch] == 1}
        if unique:
            uniques.append((rel, unique))
    uniques.sort(key=lambda item: (-len(item[1]), item[0]))

    next_idx = 1
    small_buckets: list[set[str]] = []

    for _rel, unique in uniques:
        if len(unique) >= dedicated_min:
            buckets.append((f"Content-{next_idx}", set(unique)))
            next_idx += 1
            continue
        if small_buckets and len(small_buckets[-1] | unique) <= max_bucket_chars:
            small_buckets[-1].update(unique)
        else:
            small_buckets.append(set(unique))
    if len(small_buckets) >= 2 and len(small_buckets[-1]) < 15:
        small_buckets[-2].update(small_buckets.pop())

    for group in small_buckets:
        if group:
            buckets.append((f"Content-{next_idx}", group))
            next_idx += 1

    return buckets


def collect_split_chars() -> tuple[set[str], set[str], dict[str, set[str]]]:
    if not DIST_DIR.exists():
        raise FileNotFoundError(f"dist directory not found: {DIST_DIR}")

    ui_chars = collect_base_chars()
    ui_chars.update(collect_dynamic_ui_chars())
    interactive_chars = collect_interactive_ui_chars()
    content_pages: dict[str, set[str]] = {}

    for html_file in sorted(DIST_DIR.rglob("*.html")):
        rel = html_file.relative_to(DIST_DIR).as_posix()
        visible = filter_printable(
            extract_visible_html_text(
                html_file.read_text(encoding="utf-8", errors="ignore")
            )
        )
        if is_content_only_page(rel):
            content_pages[rel] = visible
        else:
            ui_chars.update(visible)

    ui_chars = filter_printable(ui_chars)
    interactive_only = filter_printable(interactive_chars) - ui_chars
    rem_by_page: dict[str, set[str]] = {}
    for rel, chars in content_pages.items():
        rem = chars - ui_chars
        if rem:
            rem_by_page[rel] = rem
    return ui_chars, interactive_only, rem_by_page


def format_unicode_range(codepoints: set[int]) -> str:
    points = sorted(codepoints)
    parts: list[str] = []
    run_start = prev = points[0]
    for cp in points[1:]:
        if cp == prev + 1:
            prev = cp
            continue
        parts.append(
            f"U+{run_start:X}" if run_start == prev else f"U+{run_start:X}-{prev:X}"
        )
        run_start = prev = cp
    parts.append(
        f"U+{run_start:X}" if run_start == prev else f"U+{run_start:X}-{prev:X}"
    )
    return ", ".join(parts)


def read_cmap(font_path: Path) -> set[int]:
    from fontTools.ttLib import TTFont

    font = TTFont(str(font_path))
    codepoints: set[int] = set()
    for table in font["cmap"].tables:
        if table.isUnicode():
            codepoints.update(table.cmap.keys())
    font.close()
    return codepoints


def build_subset(chars: set[str], output_path: Path, tag: str) -> set[int]:
    char_file = ROOT / f".font-subset-{tag}.txt"
    char_file.write_text("".join(sorted(chars)), encoding="utf-8")
    try:
        subprocess.run(
            [
                sys.executable,
                "-m",
                "fontTools.subset",
                str(SOURCE_TTF),
                f"--text-file={char_file}",
                "--flavor=woff2",
                f"--output-file={output_path}",
                "--drop-tables+=DSIG",
                "--no-hinting",
                "--desubroutinize",
            ],
            check=True,
        )
    finally:
        char_file.unlink(missing_ok=True)
    return read_cmap(output_path)


def copy_to_dist(src: Path) -> None:
    if DIST_DIR.exists():
        DIST_FONTS_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, DIST_FONTS_DIR / src.name)


def cleanup_stale_slices(keep_names: set[str]) -> None:
    patterns = (
        "ZhuqueFangsong-Regular-Shared*.woff2",
        "ZhuqueFangsong-Regular-Interactive.woff2",
        "ZhuqueFangsong-Regular-Content*.woff2",
    )
    for directory in (PUBLIC_FONTS_DIR, DIST_FONTS_DIR):
        if not directory.exists():
            continue
        for pattern in patterns:
            for path in directory.glob(pattern):
                if path.name not in keep_names:
                    path.unlink(missing_ok=True)


def render_font_face(
    filename: str,
    codepoints: set[int],
    comment: str,
    font_display: str = "swap",
) -> str:
    return (
        "@font-face {\n"
        '  font-family: "Zhuque Fangsong UI";\n'
        f'  src: url("/assets/fonts/{filename}") format("woff2");\n'
        "  font-weight: 100 900;\n"
        "  font-style: normal;\n"
        f"  font-display: {font_display};\n"
        f"  /* {comment} */\n"
        f"  unicode-range: {format_unicode_range(codepoints)};\n"
        "}\n"
    )


def collect_crimson_codepoints(all_site_chars: set[str]) -> set[int]:
    cps = set(range(0x0020, 0x007F)) | set(CRIMSON_BASE_SYMBOLS)
    for ch in all_site_chars:
        cp = ord(ch)
        if cp in CRIMSON_ALLOWED_EXTRA:
            cps.add(cp)
    cps -= CRIMSON_EXCLUDED
    return cps


def read_navbar_brand_text() -> str:
    if not CONFIG_TS.exists():
        return "Dionys"
    raw = CONFIG_TS.read_text(encoding="utf-8", errors="ignore")
    match = NAVBAR_TEXT_RE.search(raw)
    return match.group(1) if match else "Dionys"


def _subset_font_unicodes(src_path: Path, unicodes_arg: str, out_path: Path) -> None:
    subprocess.run(
        [
            sys.executable,
            "-m",
            "fontTools.subset",
            str(src_path),
            f"--unicodes={unicodes_arg}",
            "--flavor=woff2",
            f"--output-file={out_path}",
            "--drop-tables+=DSIG",
            "--no-hinting",
            "--desubroutinize",
        ],
        check=True,
    )


def _instantiate_woff2_to_ttf(src_path: Path, weight: float, tmp_ttf: Path) -> bool:
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    font = TTFont(str(src_path))
    try:
        has_wght = "fvar" in font and any(
            axis.axisTag == "wght" for axis in font["fvar"].axes
        )
        if not has_wght:
            return False
        inst = instantiateVariableFont(font, {"wght": weight}, inplace=False)
        inst.flavor = None
        inst.save(str(tmp_ttf))
        inst.close()
        return True
    finally:
        font.close()


def build_crimson_subsets(all_site_chars: set[str]) -> list[str]:
    codepoints = collect_crimson_codepoints(all_site_chars)
    unicodes_arg = ",".join(f"U+{cp:04X}" for cp in sorted(codepoints))
    summaries: list[str] = []
    for weight in CRIMSON_WEIGHTS:
        src_path = PUBLIC_FONTS_DIR / f"CrimsonPro-{weight}.woff2"
        if not src_path.exists():
            continue
        out_path = PUBLIC_FONTS_DIR / f"CrimsonPro-{weight}-Sub.woff2"
        old_size = src_path.stat().st_size
        if weight == "Italic":
            tmp_body = ROOT / ".font-tmp-italic-500.ttf"
            tmp_brand = ROOT / ".font-tmp-italic-700.ttf"
            try:
                if _instantiate_woff2_to_ttf(src_path, 500.0, tmp_body):
                    _subset_font_unicodes(tmp_body, unicodes_arg, out_path)
                    copy_to_dist(out_path)
                    new_size = out_path.stat().st_size
                    summaries.append(
                        f"Italic(500)={old_size / 1024:.1f}KB->{new_size / 1024:.1f}KB"
                    )
                    brand_text = read_navbar_brand_text()
                    brand_cps = sorted({ord(ch) for ch in brand_text})
                    if brand_cps and _instantiate_woff2_to_ttf(
                        src_path, 700.0, tmp_brand
                    ):
                        brand_out = PUBLIC_FONTS_DIR / "CrimsonPro-BrandItalic-Sub.woff2"
                        brand_arg = ",".join(f"U+{cp:04X}" for cp in brand_cps)
                        _subset_font_unicodes(tmp_brand, brand_arg, brand_out)
                        copy_to_dist(brand_out)
                        summaries.append(
                            f"BrandItalic(700)={brand_out.stat().st_size / 1024:.1f}KB"
                        )
                    continue
            finally:
                tmp_body.unlink(missing_ok=True)
                tmp_brand.unlink(missing_ok=True)
        _subset_font_unicodes(src_path, unicodes_arg, out_path)
        copy_to_dist(out_path)
        new_size = out_path.stat().st_size
        summaries.append(
            f"{weight}={old_size / 1024:.1f}KB->{new_size / 1024:.1f}KB"
        )
    return summaries


def main() -> int:
    if not SOURCE_TTF.exists():
        print(f"subset-ui-font: source not found: {SOURCE_TTF}", file=sys.stderr)
        return 1

    ui_chars, interactive_only, rem_by_page = collect_split_chars()
    PUBLIC_FONTS_DIR.mkdir(parents=True, exist_ok=True)

    old_ui_size = UI_WOFF2.stat().st_size if UI_WOFF2.exists() else 0
    ui_codepoints = build_subset(ui_chars, UI_WOFF2, "ui")
    copy_to_dist(UI_WOFF2)

    emitted_codepoints = set(ui_codepoints)
    emitted_names = {UI_WOFF2.name}

    blocks = [
        render_font_face(
            UI_WOFF2.name,
            ui_codepoints,
            "由 scripts/subset-ui-font.py 生成：UI 壳与非内容页核心子集（预加载）。",
        )
    ]

    slice_summaries: list[str] = []
    for bucket_tag, bucket_chars in partition_content_buckets(rem_by_page):
        output_path = PUBLIC_FONTS_DIR / f"ZhuqueFangsong-Regular-{bucket_tag}.woff2"
        codepoints = build_subset(bucket_chars, output_path, bucket_tag.lower())
        codepoints -= emitted_codepoints
        if not codepoints:
            output_path.unlink(missing_ok=True)
            continue
        emitted_codepoints |= codepoints
        emitted_names.add(output_path.name)
        copy_to_dist(output_path)
        comment = (
            f"共享字符分片 {bucket_tag}（不预加载，按 unicode-range 按需拉取）。"
            if bucket_tag.startswith("Shared")
            else f"内容页字符分片 {bucket_tag}（不预加载，按 unicode-range 按需拉取）。"
        )
        blocks.append(
            render_font_face(
                output_path.name,
                codepoints,
                comment,
                font_display="swap",
            )
        )
        slice_size = output_path.stat().st_size
        slice_summaries.append(
            f"{bucket_tag}={len(bucket_chars)}c/{len(codepoints)}g/{slice_size / 1024:.0f}KB"
        )

    remaining_interactive = {
        ch for ch in interactive_only if ord(ch) not in emitted_codepoints
    }
    if remaining_interactive:
        interactive_path = (
            PUBLIC_FONTS_DIR / "ZhuqueFangsong-Regular-Interactive.woff2"
        )
        interactive_cps = build_subset(
            remaining_interactive, interactive_path, "interactive"
        )
        interactive_cps -= emitted_codepoints
        if interactive_cps:
            emitted_codepoints |= interactive_cps
            emitted_names.add(interactive_path.name)
            copy_to_dist(interactive_path)
            blocks.append(
                render_font_face(
                    interactive_path.name,
                    interactive_cps,
                    "播放器与动态提示按需字符分片（不预加载，按 unicode-range 按需拉取）。",
                    font_display="swap",
                )
            )
            slice_size = interactive_path.stat().st_size
            slice_summaries.append(
                f"Interactive={len(remaining_interactive)}c/{len(interactive_cps)}g/{slice_size / 1024:.0f}KB"
            )
        else:
            interactive_path.unlink(missing_ok=True)

    cleanup_stale_slices(emitted_names)
    TARGET_CSS.write_text("\n".join(blocks), encoding="utf-8", newline="\n")

    all_site_chars = set(ui_chars) | set(interactive_only)
    for page_chars in rem_by_page.values():
        all_site_chars.update(page_chars)
    crimson_summaries = build_crimson_subsets(all_site_chars)

    new_ui_size = UI_WOFF2.stat().st_size
    delta = (
        f"{old_ui_size / 1024:.0f}KB -> {new_ui_size / 1024:.0f}KB "
        f"({(1 - new_ui_size / old_ui_size) * 100:.0f}% smaller)"
        if old_ui_size
        else f"{new_ui_size / 1024:.0f}KB"
    )
    slices_text = ", ".join(slice_summaries) if slice_summaries else "none"
    crimson_text = ", ".join(crimson_summaries) if crimson_summaries else "none"
    print(
        f"subset-ui-font: ui={len(ui_chars)} chars -> {len(ui_codepoints)} glyphs, "
        f"{delta} | slices: {slices_text} | crimson: {crimson_text}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
