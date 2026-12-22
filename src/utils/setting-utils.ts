export type ConstructMode = "night" | "day";

export const VALID_CONSTRUCT_MODES: readonly ConstructMode[] = [
  "night",
  "day",
] as const;

export const DEFAULT_CONSTRUCT_MODE: ConstructMode = "night";
export const CONSTRUCT_MODE_STORAGE_KEY = "construct-mode";

export const CONSTRUCT_MODE_THEME_COLORS: Record<ConstructMode, string> = {
  night: "#121010",
  day: "#efe5d0",
};

export function syncThemeColorMeta(mode: ConstructMode): void {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) {
    meta.content = CONSTRUCT_MODE_THEME_COLORS[mode];
  }
}

export function isValidConstructMode(
  value: string | null | undefined,
): value is ConstructMode {
  return (
    typeof value === "string" &&
    (VALID_CONSTRUCT_MODES as readonly string[]).includes(value)
  );
}

export function getConstructMode(): ConstructMode {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(CONSTRUCT_MODE_STORAGE_KEY);
  } catch {
    // localStorage 不可用时静默降级
  }
  if (isValidConstructMode(stored)) {
    return stored;
  }
  const attr = document.documentElement.getAttribute("data-theme");
  return isValidConstructMode(attr) ? attr : DEFAULT_CONSTRUCT_MODE;
}

export function setConstructMode(mode: ConstructMode): void {
  const nextMode = isValidConstructMode(mode) ? mode : DEFAULT_CONSTRUCT_MODE;
  try {
    localStorage.setItem(CONSTRUCT_MODE_STORAGE_KEY, nextMode);
  } catch {
    // localStorage 不可用时静默降级，不影响视觉反馈
  }
  document.documentElement.setAttribute("data-theme", nextMode);
  syncThemeColorMeta(nextMode);
}

export function toggleConstructMode(): ConstructMode {
  const nextMode: ConstructMode =
    getConstructMode() === "night" ? "day" : "night";
  setConstructMode(nextMode);
  return nextMode;
}
