import { marked } from "marked";
import { parse as htmlParser } from "node-html-parser";

export function sanitizeFeedHtml(html: string): string {
  const root = htmlParser.parse(html, {
    comment: true,
  });

  root.querySelectorAll("script").forEach((element) => {
    element.remove();
  });

  root.childNodes.forEach((node) => {
    if (node.nodeType === 8) {
      node.remove();
    }
  });

  root.querySelectorAll("*").forEach((element) => {
    for (const [name, rawValue] of Object.entries(element.attributes)) {
      const value = String(rawValue || "");
      if (/^on/i.test(name)) {
        element.removeAttribute(name);
        continue;
      }

      if (
        (name === "href" || name === "src") &&
        /^\s*javascript:/i.test(value)
      ) {
        element.removeAttribute(name);
      }
    }
  });

  return root.toString();
}

export function renderFeedMarkdown(content: string | undefined): string {
  const source = String(content ?? "");
  const rendered = marked.parse(source, {
    async: false,
    gfm: true,
  });
  const html = typeof rendered === "string" ? rendered : String(rendered ?? "");

  return sanitizeFeedHtml(html);
}
