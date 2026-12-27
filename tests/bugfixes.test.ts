import assert from "node:assert/strict";
import test from "node:test";
import { rehypeImageWidth } from "../src/plugins/rehype-enhancements.mjs";
import { parseDirectiveNode } from "../src/plugins/remark-directive-rehype.js";
import { fadeAudioVolume } from "../src/scripts/music-player/audio-controller.ts";
import { resolveFeedImageImportPath } from "../src/utils/feed-image-path.ts";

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
