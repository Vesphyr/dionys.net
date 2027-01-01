import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { rehypeImageWidth } from "../src/plugins/rehype-enhancements.mjs";
import { parseDirectiveNode } from "../src/plugins/remark-directive-rehype.js";
import { fadeAudioVolume } from "../src/scripts/music-player/audio-controller.ts";
import { resolveFeedImageImportPath } from "../src/utils/feed-image-path.ts";
import { formatCount } from "../src/utils/number-utils.ts";

test("resolveFeedImageImportPath handles root, deeply nested ./, and ../ paths", () => {
  assert.equal(
    resolveFeedImageImportPath("./guide/cover.webp", "elaina.md"),
    "/src/content/posts/guide/cover.webp",
  );
  assert.equal(
    resolveFeedImageImportPath("./pic.webp", "2026/trip/post.md"),
    "/src/content/posts/2026/trip/pic.webp",
  );
  assert.equal(
    resolveFeedImageImportPath("../shared/pic.webp", "sub/post.md"),
    "/src/content/posts/shared/pic.webp",
  );
  assert.equal(
    resolveFeedImageImportPath("../../assets/pic.webp", "a/b/post.md"),
    "/src/content/posts/assets/pic.webp",
  );
  assert.equal(
    resolveFeedImageImportPath("../../../outside.webp", "post.md"),
    null,
  );
  assert.equal(
    resolveFeedImageImportPath("https://example.com/a.webp", "post.md"),
    null,
  );
  assert.equal(
    resolveFeedImageImportPath("/assets/posts/a.webp", "post.md"),
    null,
  );
});

test("parseDirectiveNode restores unknown textDirective nodes to plain text while preserving allowed directives", () => {
  const tree: {
    type: string;
    children: Array<Record<string, unknown>>;
  } = {
    type: "root",
    children: [
      {
        type: "paragraph",
        children: [
          { type: "textDirective", name: "hover", attributes: {}, children: [] },
          {
            type: "textDirective",
            name: "foo",
            attributes: {},
            children: [{ type: "text", value: "bar" }],
          },
          {
            type: "textDirective",
            name: "spoiler",
            attributes: {},
            children: [{ type: "text", value: "secret" }],
          },
          {
            type: "containerDirective",
            name: "note",
            attributes: {},
            children: [],
          },
        ],
      },
    ],
  };

  parseDirectiveNode()(tree, { _data: {} });
  const children = tree.children[0].children as Array<Record<string, unknown>>;
  assert.equal(children[0].type, "text");
  assert.equal(children[0].value, ":hover");
  assert.equal(children[1].type, "text");
  assert.equal(children[1].value, ":foo[bar]");
  assert.equal(children[2].type, "textDirective");
  assert.equal((children[2].data as { hName: string }).hName, "spoiler");
  assert.equal(children[3].type, "containerDirective");
  assert.equal((children[3].data as { hName: string }).hName, "note");
});

test("fadeAudioVolume completes immediately when document.hidden is true", () => {
  const origDoc = globalThis.document;
  const origRaf = globalThis.requestAnimationFrame;
  let rafCalled = false;
  let completed = false;
  const fakeAudio = { volume: 0.7 } as HTMLAudioElement;

  Object.defineProperty(globalThis, "document", {
    value: { hidden: true },
    configurable: true,
  });
  globalThis.requestAnimationFrame = (() => {
    rafCalled = true;
    return 1;
  }) as typeof requestAnimationFrame;

  try {
    fadeAudioVolume(fakeAudio, 0.7, 0, 200, () => {
      completed = true;
    });
    assert.equal(rafCalled, false);
    assert.equal(completed, true);
    assert.equal(fakeAudio.volume, 0);
  } finally {
    Object.defineProperty(globalThis, "document", {
      value: origDoc,
      configurable: true,
    });
    globalThis.requestAnimationFrame = origRaf;
  }
});

test("fadeAudioVolume completes via fallback timer when rAF is stalled", async () => {
  const origDoc = globalThis.document;
  const origRaf = globalThis.requestAnimationFrame;
  const origCancel = globalThis.cancelAnimationFrame;
  let completed = false;
  const fakeAudio = { volume: 1 } as HTMLAudioElement;

  Object.defineProperty(globalThis, "document", {
    value: { hidden: false },
    configurable: true,
  });
  globalThis.requestAnimationFrame = (() => 42) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => {}) as typeof cancelAnimationFrame;

  try {
    fadeAudioVolume(fakeAudio, 1, 0, 30, () => {
      completed = true;
    });
    assert.equal(completed, false);
    await new Promise((resolve) => setTimeout(resolve, 130));
    assert.equal(completed, true);
    assert.equal(fakeAudio.volume, 0);
  } finally {
    Object.defineProperty(globalThis, "document", {
      value: origDoc,
      configurable: true,
    });
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancel;
  }
});

test("rehypeImageWidth appends --img-ar for explicit dimensions and preserves w-% inline style", async () => {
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
            properties: {
              src: "https://example.com/chart.webp",
              alt: "Chart",
              width: 2800,
              height: 1360,
            },
            children: [],
          },
        ],
      },
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "img",
            properties: {
              src: "https://example.com/portrait.webp",
              alt: "Portrait w-50%",
              width: 1600,
              height: 2133,
            },
            children: [],
          },
        ],
      },
    ],
  };

  await rehypeImageWidth()(tree);
  assert.equal(
    tree.children[0].children[0].properties.style,
    "--img-ar: 2.0588;",
  );
  assert.equal(tree.children[1].tagName, "figure");
  assert.equal(
    tree.children[1].children[0].properties.style,
    "display: block; margin: 0 auto; width: 50%; height: auto; --img-ar: 0.7501;",
  );
});

test("matchesArchiveSearch supports empty, single, multi-term AND, case-insensitive, and Chinese queries", async () => {
  const origWindowDesc = Object.getOwnPropertyDescriptor(globalThis, "window");
  const origDocDesc = Object.getOwnPropertyDescriptor(globalThis, "document");
  const noop = () => {};
  Object.defineProperty(globalThis, "window", {
    value: {
      addEventListener: noop,
      removeEventListener: noop,
      dispatchEvent: () => true,
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "document", {
    value: {
      readyState: "complete",
      addEventListener: noop,
      removeEventListener: noop,
      querySelector: () => null,
      querySelectorAll: () => [],
    },
    configurable: true,
    writable: true,
  });
  let matchesArchiveSearch: (searchText: string, query: string) => boolean;
  try {
    ({ matchesArchiveSearch } = await import(
      "../src/scripts/archive-panel.ts"
    ));
  } finally {
    if (origWindowDesc) {
      Object.defineProperty(globalThis, "window", origWindowDesc);
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
    if (origDocDesc) {
      Object.defineProperty(globalThis, "document", origDocDesc);
    } else {
      delete (globalThis as { document?: unknown }).document;
    }
  }

  const hay = "交易者手册 Wyckoff 威科夫 价格行为 风控";
  assert.equal(matchesArchiveSearch(hay, ""), true);
  assert.equal(matchesArchiveSearch(hay, "   "), true);
  assert.equal(matchesArchiveSearch(hay, "交易"), true);
  assert.equal(matchesArchiveSearch(hay, "wyckoff"), true);
  assert.equal(matchesArchiveSearch(hay, "交易 WYCKOFF 风控"), true);
  assert.equal(matchesArchiveSearch(hay, "威科夫 广州"), false);
  assert.equal(matchesArchiveSearch(hay, "不存在"), false);
});

test("subset-ui-font.py marks about/ as content-only and partitions buckets disjointly", () => {
  const pyCode = [
    "import importlib.util, json",
    "spec = importlib.util.spec_from_file_location('subset_ui_font', 'scripts/subset-ui-font.py')",
    "mod = importlib.util.module_from_spec(spec)",
    "spec.loader.exec_module(mod)",
    "assert mod.is_content_only_page('about/index.html') is True",
    "assert mod.is_content_only_page('posts/a/index.html') is True",
    "assert mod.is_content_only_page('albums/trip/index.html') is True",
    "assert mod.is_content_only_page('albums/index.html') is False",
    "assert mod.is_content_only_page('index.html') is False",
    "assert mod.is_content_only_page('archive/index.html') is False",
    "big_a = {chr(0x6000 + i) for i in range(250)}",
    "big_b = {chr(0x6200 + i) for i in range(220)}",
    "shared = {'共', '享', '字'}",
    "pair = {'双', '页'}",
    "small_1 = {'甲', '乙'}",
    "small_2 = {'丙', '丁'}",
    "rem = {'posts/a/index.html': big_a | shared | pair, 'posts/b/index.html': big_b | shared | pair, 'albums/x/index.html': small_1 | shared, 'about/index.html': small_2}",
    "buckets = mod.partition_content_buckets(rem, dedicated_min=200, max_bucket_chars=300)",
    "names = [n for n, _ in buckets]",
    "assert names[0] == 'Shared-Low', names",
    "seen = set()",
    "for name, chars in buckets:",
    "    assert seen.isdisjoint(chars), f'overlap in {name}'",
    "    seen |= chars",
    "assert seen == (big_a | big_b | shared | pair | small_1 | small_2)",
    "assert len(buckets) == 5, names",
    "print(json.dumps({'names': names, 'total': len(seen)}))",
  ].join("\n");

  const result = spawnSync("python3", ["-c", pyCode], { encoding: "utf-8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const parsed = JSON.parse(result.stdout.trim()) as {
    names: string[];
    total: number;
  };
  assert.deepEqual(parsed.names, [
    "Shared-Low",
    "Content-Pair-Misc",
    "Content-1",
    "Content-2",
    "Content-3",
  ]);
  assert.equal(parsed.total, 479);
});

test("subset-ui-font.py uses font-display swap for all slices and never emits optional", () => {
  const pyCode = [
    "import importlib.util, inspect, pathlib",
    "src = pathlib.Path('scripts/subset-ui-font.py').read_text(encoding='utf-8')",
    "assert 'font_display=\"optional\"' not in src and 'font-display: optional' not in src",
    "spec = importlib.util.spec_from_file_location('subset_ui_font', 'scripts/subset-ui-font.py')",
    "mod = importlib.util.module_from_spec(spec)",
    "spec.loader.exec_module(mod)",
    "sig = inspect.signature(mod.partition_content_buckets)",
    "assert sig.parameters['dedicated_min'].default == 40",
    "assert sig.parameters['max_bucket_chars'].default == 80",
    "assert sig.parameters['pair_dedicated_min'].default == 20",
    "assert sig.parameters['pair_max_chars'].default == 60",
    "assert sig.parameters['shared_core_df'].default == 7",
    "assert sig.parameters['shared_max_chars'].default == 90",
    "assert 'font-display: swap;' in mod.render_font_face('UI.woff2', {0x4E2D}, 'ui')",
    "assert 'font-display: swap;' in mod.render_font_face('Content-1.woff2', {0x4E2D}, 'content', font_display='swap')",
  ].join("\n");
  const result = spawnSync("python3", ["-c", pyCode], { encoding: "utf-8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("findActiveHeadingIndex skips heading layout read when parent .custom-md > section does not straddle offsetTop", async () => {
  const { findActiveHeadingIndex } = await import("../src/utils/toc-utils.ts");
  let headingCalls = 0;
  const makeHeading = (
    id: string,
    secTop: number,
    secBottom: number,
    hTop: number,
  ) => {
    const section = {
      parentElement: { classList: { contains: (cls: string) => cls === "custom-md" } },
      getBoundingClientRect: () => ({ top: secTop, bottom: secBottom } as DOMRect),
      closest: () => null,
    };
    return {
      id,
      tagName: "H2",
      textContent: id,
      closest: (sel: string) => (sel === "section" ? section : null),
      getBoundingClientRect: () => {
        headingCalls += 1;
        return { top: hTop, bottom: hTop + 30 } as DOMRect;
      },
    } as unknown as Parameters<typeof findActiveHeadingIndex>[0][number];
  };

  const headings = [
    makeHeading("h1", -900, -400, -880),
    makeHeading("h2", -380, 120, -350),
    makeHeading("h3", 130, 500, 140),
    makeHeading("h4", 520, 900, 540),
    makeHeading("h5", 920, 1400, 940),
  ];

  // Binary search probes mid=2 (below -> skip), mid=0 (above -> skip), mid=1 (straddles -> read)
  assert.equal(findActiveHeadingIndex(headings, 150), 2);
  assert.equal(headingCalls, 1);

  headingCalls = 0;
  const nonStraddle = [
    makeHeading("h1", -500, -100, -480),
    makeHeading("h2", 200, 600, 220),
    makeHeading("h3", 620, 1000, 640),
  ];
  assert.equal(findActiveHeadingIndex(nonStraddle, 150), 0);
  assert.equal(headingCalls, 0);
});

test("subset-ui-font.py collect_crimson_codepoints includes ASCII and allowed symbols while excluding Chinese punctuation", () => {
  const pyCode = [
    "import importlib.util",
    "spec = importlib.util.spec_from_file_location('subset_ui_font', 'scripts/subset-ui-font.py')",
    "mod = importlib.util.module_from_spec(spec)",
    "spec.loader.exec_module(mod)",
    "cps = mod.collect_crimson_codepoints(set('Dionys café 中文 “”‘’—…'))",
    "assert ord('A') in cps and ord('z') in cps and ord('0') in cps",
    "assert ord('é') in cps",
    "assert 0x00B7 in cps and 0x2212 in cps",
    "for excluded in (0x2018, 0x2019, 0x201C, 0x201D, 0x2013, 0x2014, 0x2015, 0x2026):",
    "    assert excluded not in cps, hex(excluded)",
    "assert ord('中') not in cps",
  ].join("\n");

  const result = spawnSync("python3", ["-c", pyCode], { encoding: "utf-8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("formatCount formats integers with deterministic thousands separators", () => {
  assert.equal(formatCount(0), "0");
  assert.equal(formatCount(360), "360");
  assert.equal(formatCount(2826), "2,826");
  assert.equal(formatCount(15784), "15,784");
  assert.equal(formatCount(20261), "20,261");
});

test("subset-ui-font.py read_navbar_brand_text parses brand text from src/config.ts", () => {
  const pyCode = [
    "import importlib.util",
    "spec = importlib.util.spec_from_file_location('subset_ui_font', 'scripts/subset-ui-font.py')",
    "mod = importlib.util.module_from_spec(spec)",
    "spec.loader.exec_module(mod)",
    "assert mod.read_navbar_brand_text() == 'Dionys'",
  ].join("\n");
  const result = spawnSync("python3", ["-c", pyCode], { encoding: "utf-8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

