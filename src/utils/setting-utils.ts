const UI_TO_HUE_MULTIPLIER = 1;
const DEFAULT_HUE = 32;
/* 键名带版本：改默认色相时旧缓存会永久覆盖新默认值，升级键名即失效 */
const HUE_STORAGE_KEY = "hue-v3";

export type ArtStyleId =
  "gothic" | "baroque" | "romanticism" | "art-nouveau" | "song";

export const VALID_ART_STYLES: readonly ArtStyleId[] = [
  "gothic",
  "baroque",
  "romanticism",
  "art-nouveau",
  "song",
] as const;

export const DEFAULT_ART_STYLE: ArtStyleId = "gothic";
export const ART_STYLE_STORAGE_KEY = "art-style-v1";

function parseHue(value: string | null | undefined, fallback: number): number {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function uiToHue(uiValue: number): number {
  return Math.round(uiValue * UI_TO_HUE_MULTIPLIER);
}

function hueToUi(hue: number): number {
  return Math.round(hue / UI_TO_HUE_MULTIPLIER);
}

export function getDefaultHue(): number {
  const configCarrier = document.getElementById("config-carrier");
  if (!configCarrier) {
    return DEFAULT_HUE;
  }
  return parseHue(configCarrier.dataset.hue, DEFAULT_HUE);
}

export function getHueUI(): number {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(HUE_STORAGE_KEY);
  } catch {
    // localStorage 不可用时（无痕模式、被禁用）静默降级
  }
  const actualHue = parseHue(stored, getDefaultHue());
  return hueToUi(actualHue);
}

export function setHueUI(uiValue: number): void {
  const actualHue = uiToHue(uiValue);
  try {
    localStorage.setItem(HUE_STORAGE_KEY, String(actualHue));
  } catch {
    // localStorage 不可用时静默降级，不影响视觉反馈
  }
  document.documentElement.style.setProperty("--hue", String(actualHue));
  document.documentElement.setAttribute("data-theme-material", "silk");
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
    // 静默降级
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
    // 静默降级
  }
  document.documentElement.setAttribute("data-art-style", nextStyle);
}
