import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { SKIP, visit } from "unist-util-visit";

const ABOVE_FOLD_TEXT_CHAR_LIMIT = 240;
const imageDimensionCache = new Map();
const thumbHashCache = new Map();

function getThumbHash(diskPath) {
  const cached = thumbHashCache.get(diskPath);
  if (cached !== undefined) return cached;
  const hash = crypto
    .createHash("sha1")
    .update(fs.readFileSync(diskPath))
    .digest("hex")
    .slice(0, 8);
  thumbHashCache.set(diskPath, hash);
  return hash;
}

function getPostThumbVariant(src, suffix = ".thumb.webp") {
  if (typeof src !== "string" || !src.startsWith("/assets/posts/")) {
    return null;
  }
  const cleanPath = decodeURIComponent(src.split(/[?#]/, 1)[0]);
  if (cleanPath.toLowerCase().endsWith(".thumb.webp")) return null;
  if (!/\.(jpe?g|webp)$/i.test(cleanPath)) return null;
  const thumbPublicPath = cleanPath.replace(/\.(jpe?g|webp)$/i, suffix);
  const thumbDiskPath = path.join(
    process.cwd(),
    "public",
    thumbPublicPath.slice(1),
  );
  if (!fs.existsSync(thumbDiskPath)) return null;
  return `${thumbPublicPath}?v=${getThumbHash(thumbDiskPath)}`;
}

function getPostThumbPath(src) {
  return getPostThumbVariant(src, ".thumb.webp");
}

export function resolveOrientedDimensions(meta) {
  if (!meta?.width || !meta?.height) return null;
  const swapped =
    typeof meta.orientation === "number" &&
    meta.orientation >= 5 &&
    meta.orientation <= 8;
  return swapped
    ? { width: meta.height, height: meta.width }
    : { width: meta.width, height: meta.height };
}

async function getLocalImageDimensions(src) {
  if (imageDimensionCache.has(src)) {
    return imageDimensionCache.get(src);
  }

  let result = null;
  try {
    const cleanPath = decodeURIComponent(src.split(/[?#]/, 1)[0]);
    const filePath = path.join(process.cwd(), "public", cleanPath.slice(1));
    if (fs.existsSync(filePath)) {
      const meta = await sharp(filePath).metadata();
      result = resolveOrientedDimensions(meta);
    }
  } catch {
    result = null;
  }

  imageDimensionCache.set(src, result);
  return result;
}

export function rehypeWrapTable() {
  return (tree) => {
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName === "table" && parent) {
        parent.children[index] = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["table-wrapper"],
            tabIndex: 0,
            role: "region",
            ariaLabel: "数据表格",
          },
          children: [node],
        };
      }
    });
  };
}
export function rehypeTableHeaderScope() {
  return (tree) => {
    visit(tree, "element", (node) => {
      if (node.tagName !== "thead") return;
      const setScope = (child) => {
        if (child.tagName === "th") {
          child.properties = { ...(child.properties || {}), scope: "col" };
        }
        (child.children || []).forEach(setScope);
      };
      setScope(node);
    });
  };
}
function appendImgAspectRatio(props, width, height) {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const ratio = Number((w / h).toFixed(4));
  const existing = typeof props.style === "string" ? props.style.trim() : "";
  if (existing.includes("--img-ar:")) return;
  const sep = existing ? (existing.endsWith(";") ? " " : "; ") : "";
  props.style = `${existing}${sep}--img-ar: ${ratio};`;
}

export function rehypeImageWidth() {
  const regex = / w-([0-9]+)%/;
  return async (tree) => {
    const localImages = [];
    const seenImages = new WeakSet();
    let localImgIndex = 0;
    let precedingChars = 0;

    visit(tree, (node, index, parent) => {
      if (
        node.type === "element" &&
        (node.tagName === "script" || node.tagName === "style")
      ) {
        return SKIP;
      }
      if (node.type === "text") {
        if (localImgIndex === 0) {
          precedingChars += String(node.value || "").replace(/\s+/g, "").length;
        }
        return;
      }
      if (node.type !== "element" || node.tagName !== "img") return;
      if (seenImages.has(node)) return;
      seenImages.add(node);

      const props = (node.properties ??= {});
      const src = typeof props.src === "string" ? props.src : "";
      if (src.startsWith("/assets/") || src.startsWith("/images/")) {
        if (
          localImgIndex === 0 &&
          precedingChars <= ABOVE_FOLD_TEXT_CHAR_LIMIT
        ) {
          props.loading ??= "eager";
          props.fetchpriority ??= "high";
        } else {
          props.loading ??= "lazy";
        }
        localImgIndex += 1;
        props.decoding ??= "async";
        if (!props.width || !props.height) {
          localImages.push({ node, props, src });
        }
      }

      if (typeof props.alt === "string") {
        const match = props.alt.match(regex);
        if (match) {
          const width = match[1];
          props.alt = props.alt.replace(regex, "").trim();
          props.style = `display: block; margin: 0 auto; width: ${width}%; height: auto;`;
          const figureChildren = [node];
          if (props.title) {
            figureChildren.push({
              type: "element",
              tagName: "figcaption",
              properties: { className: ["md-figcaption"] },
              children: [{ type: "text", value: props.title }],
            });
          }
          if (parent && index !== undefined) {
            const parentNonWs =
              parent.type === "element" && parent.tagName === "p"
                ? (parent.children || []).filter((c) => !isWhitespaceText(c))
                : [];
            if (
              parent.type === "element" &&
              parent.tagName === "p" &&
              parentNonWs.length === 1 &&
              parentNonWs[0] === node
            ) {
              parent.tagName = "figure";
              parent.properties = { className: ["md-figure"] };
              parent.children = figureChildren;
            } else {
              parent.children[index] = {
                type: "element",
                tagName: "figure",
                properties: { className: ["md-figure"] },
                children: figureChildren,
              };
            }
          }
        }
      }

      if (props.width && props.height) {
        appendImgAspectRatio(props, props.width, props.height);
      }
    });

    await Promise.all(
      localImages.map(async ({ node, props, src }) => {
        const dims = await getLocalImageDimensions(src);
        if (!dims) return;
        props.width ??= dims.width;
        props.height ??= dims.height;
        appendImgAspectRatio(props, props.width, props.height);
        const thumbSrc = getPostThumbPath(src);
        if (dims.width > 900) {
          const sizes = props.sizes ?? "(max-width: 767px) 92vw, 760px";
          const xsAvifSrc = getPostThumbVariant(src, ".thumb-480.avif");
          const smAvifSrc = getPostThumbVariant(src, ".thumb-640.avif");
          const avifSrc = getPostThumbVariant(src, ".thumb.avif");
          const hasAvif = Boolean(xsAvifSrc || smAvifSrc || avifSrc);

          if (thumbSrc) {
            props["data-src"] ??= src;
            props.src = thumbSrc;
            props.srcSet = `${thumbSrc} 840w`;
            props.sizes = sizes;
          } else if (hasAvif) {
            props["data-src"] ??= src;
          }

          if (hasAvif) {
            const avifSrcSet = [
              xsAvifSrc ? `${xsAvifSrc} 480w` : "",
              smAvifSrc ? `${smAvifSrc} 640w` : "",
              avifSrc ? `${avifSrc} 840w` : "",
            ]
              .filter(Boolean)
              .join(", ");
            const imgClone = {
              type: "element",
              tagName: "img",
              properties: { ...props },
              children: [],
            };
            const sourceNode = {
              type: "element",
              tagName: "source",
              properties: {
                type: "image/avif",
                srcSet: avifSrcSet,
                sizes,
              },
              children: [],
            };
            node.tagName = "picture";
            node.properties = {};
            node.children = [sourceNode, imgClone];
          }
        }
      }),
    );
  };
}

function isWhitespaceText(node) {
  return node?.type === "text" && /^\s*$/.test(node.value || "");
}

function isRawVideoNode(node) {
  return (
    node?.type === "raw" &&
    /^<video\b[\s\S]*<\/video>$/i.test((node.value || "").trim())
  );
}

function isSplitRawVideoChildren(nonWs) {
  return (
    nonWs.length === 2 &&
    nonWs[0]?.type === "raw" &&
    nonWs[1]?.type === "raw" &&
    /^<video\b[^>]*>$/i.test((nonWs[0].value || "").trim()) &&
    /^<\/video>$/i.test((nonWs[1].value || "").trim())
  );
}

function isStandaloneMediaNode(node) {
  if (!node) return false;
  if (node.type === "element" && node.tagName === "p") {
    const nonWs = (node.children || []).filter((c) => !isWhitespaceText(c));
    if (isSplitRawVideoChildren(nonWs)) return true;
    if (nonWs.length !== 1) return false;
    const only = nonWs[0];
    return (
      (only.type === "element" &&
        ["img", "picture", "video", "figure"].includes(only.tagName)) ||
      isRawVideoNode(only)
    );
  }
  return (
    (node.type === "element" &&
      (node.tagName === "video" || node.tagName === "figure")) ||
    isRawVideoNode(node)
  );
}

function unwrapMediaChildren(node) {
  if (node.type === "element" && node.tagName === "p") {
    return (node.children || []).filter((c) => !isWhitespaceText(c));
  }
  return [node];
}

function groupConsecutiveMedia(container) {
  if (!container || !Array.isArray(container.children)) return;
  const children = container.children;
  const nextChildren = [];
  let i = 0;

  while (i < children.length) {
    const child = children[i];
    if (!isStandaloneMediaNode(child)) {
      const isMediaGrid =
        child?.type === "element" &&
        Array.isArray(child.properties?.className) &&
        child.properties.className.includes("md-media-grid");
      if (!isMediaGrid && Array.isArray(child?.children)) {
        groupConsecutiveMedia(child);
      }
      nextChildren.push(child);
      i += 1;
      continue;
    }

    const mediaNodes = [child];
    let j = i + 1;

    while (j < children.length) {
      let k = j;
      while (k < children.length && isWhitespaceText(children[k])) {
        k += 1;
      }
      if (k < children.length && isStandaloneMediaNode(children[k])) {
        mediaNodes.push(children[k]);
        j = k + 1;
      } else {
        break;
      }
    }

    if (mediaNodes.length >= 2) {
      const gridItems = mediaNodes.map((m) => ({
        type: "element",
        tagName: "div",
        properties: { className: ["md-media-item"] },
        children: unwrapMediaChildren(m),
      }));
      for (const item of gridItems) {
        visit(item, "element", (el) => {
          if (
            (el.tagName === "img" || el.tagName === "source") &&
            el.properties?.srcSet
          ) {
            el.properties.sizes = "(max-width: 767px) 46vw, 380px";
          }
        });
      }
      nextChildren.push({
        type: "element",
        tagName: "div",
        properties: { className: ["md-media-grid"] },
        children: gridItems,
      });
    } else {
      nextChildren.push(child);
    }

    i = j;
  }

  container.children = nextChildren;
}

export function rehypeMediaGrid() {
  return (tree) => {
    groupConsecutiveMedia(tree);
  };
}
