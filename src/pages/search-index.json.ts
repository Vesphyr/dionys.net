import { render } from "astro:content";
import type { APIRoute, MarkdownHeading } from "astro";
import { scanAlbums } from "@utils/album-scanner";
import { getSortedPosts } from "@utils/content-utils";
import { formatDateToYYYYMMDD } from "@utils/date-utils";
import { getPostUrl } from "@utils/url-utils";

const MAX_BODY_EXCERPT_LENGTH = 4000;

function stripMarkdown(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^[#>*\-\d.\s]+/gm, " ")
    .replace(/[*_~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_BODY_EXCERPT_LENGTH);
}

export const GET: APIRoute = async () => {
  const [posts, albums] = await Promise.all([getSortedPosts(), scanAlbums()]);

  const indexedPosts = await Promise.all(
    posts.map(async (entry) => {
      const { headings } = await render(entry);
      return {
        title: entry.data.title,
        url: getPostUrl(entry),
        category: entry.data.category || "未分类",
        tags: entry.data.tags ?? [],
        published: formatDateToYYYYMMDD(entry.data.published),
        description: entry.data.description || "",
        headings: (headings as MarkdownHeading[])
          .filter((h: MarkdownHeading) => h.depth >= 2 && h.depth <= 3)
          .map((h: MarkdownHeading) => ({
            text: h.text.replace(/\s*#+\s*$/, "").trim(),
            slug: h.slug,
          })),
        excerpt: stripMarkdown(entry.body || ""),
      };
    }),
  );

  const indexedAlbums = albums.map((album) => ({
    title: album.title,
    url: `/albums/${album.id}/`,
    location: album.location || "",
    tags: album.tags ?? [],
    date: album.date,
    description: album.description || "",
    count: album.photos.length,
  }));

  return new Response(
    JSON.stringify({
      posts: indexedPosts,
      albums: indexedAlbums,
    }),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
};
