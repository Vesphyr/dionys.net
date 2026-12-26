export function resolveFeedImageImportPath(
  src: string,
  postId: string,
): string | null {
  if (
    !src ||
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("/")
  ) {
    return null;
  }

  const normalizedId = postId.replace(/\\/g, "/");
  const lastSlash = normalizedId.lastIndexOf("/");
  const postDir = lastSlash >= 0 ? normalizedId.slice(0, lastSlash) : "";
  const baseDir = postDir
    ? `/src/content/posts/${postDir}/`
    : "/src/content/posts/";

  try {
    const resolved = new URL(src, `https://local.invalid${baseDir}`).pathname;
    if (!resolved.startsWith("/src/content/")) {
      return null;
    }
    return resolved;
  } catch {
    return null;
  }
}
