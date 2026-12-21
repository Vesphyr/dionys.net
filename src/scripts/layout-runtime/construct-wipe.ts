import { isValidArtStyle } from "../../utils/setting-utils";

const WIPE_ID = "construct-wipe";
const ACTIVE_CLASS = "is-wiping-in";
const EXIT_CLASS = "is-wiping-out";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

let exitTimer: ReturnType<typeof setTimeout> | undefined;
let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
let safetyTimer: ReturnType<typeof setTimeout> | undefined;
let isWiping = false;
let initialized = false;

function isConstructivismActive(): boolean {
  const attr = document.documentElement.getAttribute("data-art-style");
  return isValidArtStyle(attr) && attr === "constructivism";
}

function getWipeElement(): HTMLElement | null {
  const el = document.getElementById(WIPE_ID);
  return el instanceof HTMLElement ? el : null;
}

function clearTimers(): void {
  if (exitTimer !== undefined) {
    clearTimeout(exitTimer);
    exitTimer = undefined;
  }
  if (cleanupTimer !== undefined) {
    clearTimeout(cleanupTimer);
    cleanupTimer = undefined;
  }
  if (safetyTimer !== undefined) {
    clearTimeout(safetyTimer);
    safetyTimer = undefined;
  }
}

function resetWipe(el: HTMLElement | null): void {
  clearTimers();
  isWiping = false;
  if (!el) return;
  el.classList.remove(ACTIVE_CLASS, EXIT_CLASS);
  el.setAttribute("aria-hidden", "true");
}

function formatDestination(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const path = parsed.pathname || "/";
    return `→ ${path.toUpperCase()}`;
  } catch {
    return "→ /";
  }
}

function playWipeIn(destUrl?: string): void {
  if (!isConstructivismActive()) return;
  if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;
  const el = getWipeElement();
  if (!el) return;

  clearTimers();
  const destEl = el.querySelector("[data-wipe-dest]");
  if (destEl instanceof HTMLElement && destUrl) {
    destEl.textContent = formatDestination(destUrl);
  }

  el.classList.remove(EXIT_CLASS);
  // 强制重排以保证连续快速切换页面时动画从头触发
  void el.offsetWidth;
  el.classList.add(ACTIVE_CLASS);
  isWiping = true;

  // 兜底解锁，避免导航被取消或异常中止时红板卡在屏幕中央
  safetyTimer = setTimeout(() => {
    playWipeOut();
  }, 950);
}

function playWipeOut(): void {
  const el = getWipeElement();
  if (!el || !isWiping) {
    resetWipe(el);
    return;
  }
  clearTimers();

  exitTimer = setTimeout(() => {
    el.classList.remove(ACTIVE_CLASS);
    el.classList.add(EXIT_CLASS);
    cleanupTimer = setTimeout(() => {
      resetWipe(el);
    }, 300);
  }, 45);
}

export function initConstructivismWipe(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  document.addEventListener("astro:before-preparation", (event) => {
    const ev = event as Event & { to?: URL };
    const nextHref = ev.to?.href ?? "";
    const curHref = window.location.href;
    if (nextHref && nextHref.split("#")[0] === curHref.split("#")[0]) {
      return;
    }
    playWipeIn(nextHref);
  });

  document.addEventListener("astro:after-swap", () => {
    if (!isConstructivismActive()) {
      resetWipe(getWipeElement());
      return;
    }
    playWipeOut();
  });

  document.addEventListener("astro:page-load", () => {
    if (!isConstructivismActive() || !isWiping) {
      resetWipe(getWipeElement());
      return;
    }
    playWipeOut();
  });
}
