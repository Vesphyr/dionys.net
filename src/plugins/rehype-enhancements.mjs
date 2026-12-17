import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { visit } from "unist-util-visit";

const imageDimensionCache = new Map();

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
      if (meta.width && meta.height) {
        result = { width: meta.width, height: meta.height };
      }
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
          properties: { className: ["table-wrapper"] },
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
export function rehypeImageWidth() {
  const regex = / w-([0-9]+)%/;
  return async (tree) => {
    const localImages = [];

    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "img") return;

      const props = (node.properties ??= {});
      const src = typeof props.src === "string" ? props.src : "";
      if (src.startsWith("/assets/") || src.startsWith("/images/")) {
        props.loading ??= "lazy";
        props.decoding ??= "async";
        if (!props.width || !props.height) {
          localImages.push({ props, src });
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
            parent.children[index] = {
              type: "element",
              tagName: "figure",
              properties: { className: ["md-figure"] },
              children: figureChildren,
            };
          }
        }
      }
    });

    await Promise.all(
      localImages.map(async ({ props, src }) => {
        const dims = await getLocalImageDimensions(src);
        if (!dims) return;
        props.width ??= dims.width;
        props.height ??= dims.height;
      }),
    );
  };
}
