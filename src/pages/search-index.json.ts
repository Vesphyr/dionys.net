import type { APIRoute, MarkdownHeading } from "astro";
import { render } from "astro:content";
import { getSortedPosts } from "../utils/content-utils";
import { getPostUrl } from "../utils/url-utils";

export interface SearchIndexItem {
  title: string;
  description: string;
  url: string;
  category: string;
  tags: string[];
  published: string;
  headings: Array<{ text: string; slug: string }>;
  content: string;
}

function stripMarkdown(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/\$[^$\n]+\$/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const GET: APIRoute = async () => {
  const posts = await getSortedPosts();

  const items: SearchIndexItem[] = await Promise.all(
    posts.map(async (post) => {
      const { headings } = await render(post);
      return {
        title: post.data.title,
        description: post.data.description || "",
        url: getPostUrl(post),
        category: post.data.category || "",
        tags: post.data.tags || [],
        published: post.data.published.toISOString().slice(0, 10),
        headings: headings
          .filter((h: MarkdownHeading) => h.depth <= 3)
          .map((h: MarkdownHeading) => ({
            text: h.text.replace(/\s*#+\s*$/, ""),
            slug: h.slug,
          })),
        content: stripMarkdown(post.body || ""),
      };
    }),
  );

  return new Response(JSON.stringify(items), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
};
