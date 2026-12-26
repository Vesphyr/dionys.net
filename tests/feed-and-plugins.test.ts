import assert from "node:assert/strict";
import test from "node:test";
import {
  rehypeImageWidth,
  rehypeMediaGrid,
  rehypeWrapTable,
  resolveOrientedDimensions,
} from "../src/plugins/rehype-enhancements.mjs";
import {
  buildBlogPostingJsonLd,
  serializeJsonLd,
} from "../src/utils/blog-schema.ts";
import {
  absolutizeFeedMediaAndLinks,
  sanitizeFeedHtml,
} from "../src/utils/feed-html.ts";
import { assignAdjacentPosts } from "../src/utils/post-sort.ts";

test("absolutizeFeedMediaAndLinks absolutizes video/poster/source/img/a URLs and strips unsafe markup", () => {
  const input = [
    '<video src="/assets/posts/demo.mp4" poster="/assets/posts/poster.jpg">',
    '<source src="/assets/posts/demo.webm" type="video/webm" />',
    "</video>",
    '<img src="/assets/posts/pic.jpg" />',
    '<img src="data:image/png;base64,iVBORw0KGgo=" />',
    '<a href="/posts/hello/">hello</a>',
    '<a href="data:text/html,<script>alert(1)</script>">bad-data</a>',
    '<button formaction="https://evil.example">x</button>',
    '<iframe src="https://evil.example"></iframe>',
    "<div><!-- nested comment -->safe</div>",
  ].join("");

  const output = absolutizeFeedMediaAndLinks(input, "https://dionys.net");
  assert.match(output, /src="https:\/\/dionys\.net\/assets\/posts\/demo\.mp4"/);
  assert.match(output, /poster="https:\/\/dionys\.net\/assets\/posts\/poster\.jpg"/);
  assert.match(output, /src="https:\/\/dionys\.net\/assets\/posts\/demo\.webm"/);
  assert.match(output, /src="https:\/\/dionys\.net\/assets\/posts\/pic\.jpg"/);
  assert.match(output, /src="data:image\/png;base64,iVBORw0KGgo="/);
  assert.match(output, /href="https:\/\/dionys\.net\/posts\/hello\/"/);
  assert.doesNotMatch(output, /iframe|formaction|data:text\/html|nested comment/);

  assert.equal(sanitizeFeedHtml("<p><!-- inner -->ok</p>"), "<p>ok</p>");
});

test("rehypeImageWidth promotes solo w-% image paragraphs to figure and rehypeMediaGrid groups consecutive figures", async () => {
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
              src: "https://example.com/a.jpg",
              alt: "Caption A w-50%",
              title: "Fig A",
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
              src: "https://example.com/b.jpg",
              alt: "Caption B w-50%",
            },
            children: [],
          },
        ],
      },
    ],
  };

  await rehypeImageWidth()(tree);
  assert.equal(tree.children[0].tagName, "figure");
  assert.equal(tree.children[1].tagName, "figure");

  rehypeMediaGrid()(tree);
  assert.equal(tree.children.length, 1);
  assert.deepEqual(tree.children[0].properties.className, ["md-media-grid"]);
  assert.equal(tree.children[0].children.length, 2);
  assert.equal(tree.children[0].children[0].children[0].tagName, "figure");
});

test("rehypeWrapTable adds keyboard region attributes and rehypeImageWidth prioritizes first local image", async () => {
  const tableTree = {
    type: "root",
    children: [{ type: "element", tagName: "table", properties: {}, children: [] }],
  };
  rehypeWrapTable()(tableTree);
  assert.deepEqual(tableTree.children[0].properties, {
    className: ["table-wrapper"],
    tabIndex: 0,
    role: "region",
    ariaLabel: "数据表格",
  });

  const imgTree = {
    type: "root",
    children: [
      {
        type: "element",
        tagName: "img",
        properties: { src: "/images/first.webp", width: 800, height: 600 },
        children: [],
      },
      {
        type: "element",
        tagName: "img",
        properties: { src: "/images/second.webp", width: 800, height: 600 },
        children: [],
      },
    ],
  };
  await rehypeImageWidth()(imgTree);
  assert.equal(imgTree.children[0].properties.loading, "eager");
  assert.equal(imgTree.children[0].properties.fetchpriority, "high");
  assert.equal(imgTree.children[1].properties.loading, "lazy");
  assert.equal(imgTree.children[1].properties.fetchpriority, undefined);
});

test("resolveOrientedDimensions swaps width and height for EXIF orientations 5-8", () => {
  assert.deepEqual(
    resolveOrientedDimensions({ width: 4000, height: 3000, orientation: 1 }),
    { width: 4000, height: 3000 },
  );
  assert.deepEqual(
    resolveOrientedDimensions({ width: 4000, height: 3000, orientation: 6 }),
    { width: 3000, height: 4000 },
  );
  assert.deepEqual(
    resolveOrientedDimensions({ width: 4000, height: 3000, orientation: 8 }),
    { width: 3000, height: 4000 },
  );
  assert.equal(resolveOrientedDimensions({ width: 0, height: 100 }), null);
});

test("serializeJsonLd escapes closing script tags and buildBlogPostingJsonLd includes publisher", () => {
  const serialized = serializeJsonLd({ headline: "</script><script>alert(1)" });
  assert.doesNotMatch(serialized, /</);
  assert.match(serialized, /\\u003c\/script>/);

  const schema = buildBlogPostingJsonLd({
    title: "Test Post",
    published: new Date("2026-04-01T00:00:00Z"),
    authorName: "Dionys",
    siteTitle: "Dionys Blog",
    siteUrl: "https://dionys.net/",
    defaultLang: "zh-CN",
  });
  assert.deepEqual(schema.publisher, {
    "@type": "Organization",
    name: "Dionys Blog",
    url: "https://dionys.net/",
    logo: {
      "@type": "ImageObject",
      url: "https://dionys.net/favicon/favicon.png",
    },
  });
});

test("assignAdjacentPosts uses canonical permalink/alias slug instead of raw id", () => {
  const posts = [
    {
      id: "notes/first.md",
      data: {
        title: "First",
        published: new Date("2026-04-02T00:00:00Z"),
        permalink: "/posts/custom-first/",
      },
    },
    {
      id: "notes/second.md",
      data: {
        title: "Second",
        published: new Date("2026-04-01T00:00:00Z"),
        alias: "/posts/custom-second/",
      },
    },
  ];

  assignAdjacentPosts(posts);
  assert.equal(posts[0].data.prevSlug, "custom-second");
  assert.equal(posts[1].data.nextSlug, "custom-first");
});
