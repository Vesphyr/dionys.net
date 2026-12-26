import { getImage } from "astro:assets";
import type { APIContext, ImageMetadata } from "astro";
import { parse as htmlParser } from "node-html-parser";
import type { CollectionEntry } from "astro:content";
import { absolutizeFeedMediaAndLinks, renderFeedMarkdown } from "./feed-html";
import { resolveFeedImageImportPath } from "./feed-image-path";

const imagesGlob = import.meta.glob<{
  default: ImageMetadata;
}>("/src/content/**/*.{jpeg,jpg,png,gif,webp,avif,svg}");

function absolutizeLink(value: string, context: APIContext): string {
  if (!context.site) return value;
  try {
    return new URL(value, context.site).href;
  } catch {
    return value;
  }
}

export async function processImagesInContent(
  body: string,
  post: CollectionEntry<"posts">,
  context: APIContext,
): Promise<string> {
  const html = htmlParser.parse(body);
  const images = html.querySelectorAll("img");

  for (const img of images) {
    const src = img.getAttribute("src");
    if (!src) {
      continue;
    }

    const importPath = resolveFeedImageImportPath(src, post.id);
    if (importPath) {
      const imageMod = await imagesGlob[importPath]?.()?.then(
        (result) => result.default,
      );
      if (imageMod) {
        const optimizedImg = await getImage({ src: imageMod });
        img.setAttribute("src", absolutizeLink(optimizedImg.src, context));
      }
    } else if (src.startsWith("/")) {
      img.setAttribute("src", absolutizeLink(src, context));
    }
  }

  return absolutizeFeedMediaAndLinks(html.toString(), context.site);
}

export function parseMarkdown(content: string | undefined): string {
  return renderFeedMarkdown(content);
}
