export type ArtStyleId = "gothic" | "baroque" | "romanticism" | "art-nouveau";

export const VALID_ART_STYLES: readonly ArtStyleId[] = [
  "gothic",
  "baroque",
  "romanticism",
  "art-nouveau",
] as const;

export const DEFAULT_ART_STYLE: ArtStyleId = "gothic";
export const ART_STYLE_STORAGE_KEY = "art-style-v1";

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
}
