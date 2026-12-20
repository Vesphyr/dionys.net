export type ArtStyleId =
  "constructivism" | "space" | "neoclassicism" | "romanticism";

export const VALID_ART_STYLES: readonly ArtStyleId[] = [
  "constructivism",
  "space",
  "neoclassicism",
  "romanticism",
] as const;

export const DEFAULT_ART_STYLE: ArtStyleId = "constructivism";
export const ART_STYLE_STORAGE_KEY = "art-style-v2";

export const ART_STYLE_THEME_COLORS: Record<ArtStyleId, string> = {
  constructivism: "#121010",
  space: "#071028",
  neoclassicism: "#18171a",
  romanticism: "#0b1e30",
};

export function syncThemeColorMeta(style: ArtStyleId): void {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) {
    meta.content = ART_STYLE_THEME_COLORS[style];
  }
}

export function isValidArtStyle(
  value: string | null | undefined,
): value is ArtStyleId {
  return (
    typeof value === "string" &&
    (VALID_ART_STYLES as readonly string[]).includes(value)
  );
}

export function getArtStyle(): ArtStyleId {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(ART_STYLE_STORAGE_KEY);
  } catch {
    // localStorage 不可用时静默降级
  }
  if (isValidArtStyle(stored)) {
    return stored;
  }
  const attr = document.documentElement.getAttribute("data-art-style");
  return isValidArtStyle(attr) ? attr : DEFAULT_ART_STYLE;
}

export function setArtStyle(style: ArtStyleId): void {
  const nextStyle = isValidArtStyle(style) ? style : DEFAULT_ART_STYLE;
  try {
    localStorage.setItem(ART_STYLE_STORAGE_KEY, nextStyle);
  } catch {
    // localStorage 不可用时静默降级，不影响视觉反馈
  }
  document.documentElement.setAttribute("data-art-style", nextStyle);
  syncThemeColorMeta(nextStyle);
}
