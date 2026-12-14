const MARKDOWN_EXTENSION_PATTERN = /\.(md|mdx|markdown)$/i;

export type PostRouteLike = {
  id: string;
  data?: {
    alias?: string;
    permalink?: string;
  };
};

function trimRouteSlashes(value?: string): string {
  return String(value || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

function normalizePostScopedSlug(value?: string): string {
  const normalized = trimRouteSlashes(value);
  return normalized.replace(/^posts\//, "");
}

export function getDefaultPostSlug(id: string): string {
  return String(id || "").replace(MARKDOWN_EXTENSION_PATTERN, "");
}

export function getAliasPostSlug(alias?: string): string {
  return normalizePostScopedSlug(alias);
}

export function getPermalinkPostSlug(permalink?: string): string {
  return normalizePostScopedSlug(permalink);
}

export function getCanonicalPostSlug(post: PostRouteLike): string {
  return (
    getPermalinkPostSlug(post?.data?.permalink) ||
    getAliasPostSlug(post?.data?.alias) ||
    getDefaultPostSlug(post?.id)
  );
}

export function getAllPostSlugs(post: PostRouteLike): string[] {
  const candidates = [
    getDefaultPostSlug(post?.id),
    getAliasPostSlug(post?.data?.alias),
    getPermalinkPostSlug(post?.data?.permalink),
  ];
  return candidates.filter(
    (slug, index) => Boolean(slug) && candidates.indexOf(slug) === index,
  );
}
