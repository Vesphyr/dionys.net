import { marked } from "marked";
import { parse as htmlParser } from "node-html-parser";

function removeCommentsRecursively(node: {
  childNodes?: Array<{
    nodeType?: number;
    remove?: () => void;
    childNodes?: unknown[];
  }>;
}): void {
  if (!node.childNodes) return;
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 8) {
      child.remove?.();
    } else if (Array.isArray(child.childNodes)) {
      removeCommentsRecursively(child as typeof node);
    }
  }
}

export function sanitizeFeedHtml(html: string): string {
  const root = htmlParser.parse(html, {
    comment: true,
  });

  root.querySelectorAll("script, iframe, object, embed").forEach((element) => {
    element.remove();
  });

  removeCommentsRecursively(root);

  root.querySelectorAll("*").forEach((element) => {
    for (const [name, rawValue] of Object.entries(element.attributes)) {
      const value = String(rawValue || "").trim();
      if (/^on/i.test(name) || /^formaction$/i.test(name)) {
        element.removeAttribute(name);
        continue;
      }

      if (name === "href" || name === "src" || name === "poster") {
        if (/^javascript:/i.test(value)) {
          element.removeAttribute(name);
          continue;
        }
        if (/^data:/i.test(value)) {
          const isAllowedImageData =
            name === "src" &&
            element.tagName?.toLowerCase() === "img" &&
            /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(value);
          if (!isAllowedImageData) {
            element.removeAttribute(name);
          }
        }
      }
    }
  });

  return root.toString();
}

export function absolutizeFeedMediaAndLinks(
  html: string,
  site: string | URL | undefined,
): string {
  const parsed = htmlParser.parse(html);
  const absolutize = (value: string): string => {
    if (!site) return value;
    try {
      return new URL(value, site).href;
    } catch {
      return value;
    }
  };

  parsed.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src");
    if (src && src.startsWith("/")) {
      img.setAttribute("src", absolutize(src));
    }
  });

  parsed.querySelectorAll("video").forEach((video) => {
    const src = video.getAttribute("src");
    if (src && src.startsWith("/")) {
      video.setAttribute("src", absolutize(src));
    }
    const poster = video.getAttribute("poster");
    if (poster && poster.startsWith("/")) {
      video.setAttribute("poster", absolutize(poster));
    }
  });

  parsed.querySelectorAll("source").forEach((source) => {
    const src = source.getAttribute("src");
    if (src && src.startsWith("/")) {
      source.setAttribute("src", absolutize(src));
    }
  });

  parsed.querySelectorAll("a").forEach((anchor) => {
    const href = anchor.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:")) {
      return;
    }
    if (href.startsWith("/")) {
      anchor.setAttribute("href", absolutize(href));
    }
  });

  return sanitizeFeedHtml(parsed.toString());
}

export function renderFeedMarkdown(content: string | undefined): string {
  const source = String(content ?? "").replace(
    /^::music-card\{[^}]*id="([^"]+)"[^}]*\}\s*$/gm,
    (_, id: string) =>
      `[推荐曲目：在站点播放器收听](/?track=${encodeURIComponent(id.trim())})`,
  );
  const rendered = marked.parse(source, {
    async: false,
    gfm: true,
  });
  const html = typeof rendered === "string" ? rendered : String(rendered ?? "");

  return sanitizeFeedHtml(html);
}
