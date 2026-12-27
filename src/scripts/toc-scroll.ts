let cancelActiveRecalibration: (() => void) | null = null;
let swapCleanupBound = false;

function ensureSwapCleanupBound(): void {
  if (swapCleanupBound || typeof document === "undefined") return;
  swapCleanupBound = true;
  document.addEventListener("astro:before-swap", () => {
    if (cancelActiveRecalibration) {
      cancelActiveRecalibration();
      cancelActiveRecalibration = null;
    }
    delete document.documentElement.dataset.tocJumping;
  });
}

/**
 * Scrolls to a heading while recalibrating once content-visibility: auto
 * sections along the jump path finish expanding to their true heights.
 */
export function scrollToHeading(
  element: HTMLElement,
  id: string,
  offset = 88,
): void {
  ensureSwapCleanupBound();
  if (cancelActiveRecalibration) {
    cancelActiveRecalibration();
    cancelActiveRecalibration = null;
  }

  // Keep sections fully rendered after the first jump: re-enabling
  // content-visibility would shrink skipped sections and shift the target.
  document.documentElement.dataset.tocJumping = "true";

  const targetTop = Math.max(
    0,
    element.getBoundingClientRect().top + window.scrollY - offset,
  );
  const behavior: ScrollBehavior = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches
    ? "auto"
    : "smooth";

  window.scrollTo({ top: targetTop, behavior });
  window.history.replaceState(window.history.state, "", `#${id}`);

  let attempts = 0;
  const maxAttempts = 3;
  let timerId: number | null = null;
  let rafId: number | null = null;
  let disposed = false;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener("scrollend", onScrollEnd);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("wheel", onUserCancel);
    window.removeEventListener("touchstart", onUserCancel);
    window.removeEventListener("pointerdown", onUserCancel);
    window.removeEventListener("keydown", onUserCancel);
    if (cancelActiveRecalibration === cleanup) {
      cancelActiveRecalibration = null;
    }
  };

  const recalibrate = () => {
    if (disposed || !element.isConnected) {
      cleanup();
      return;
    }
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    const delta = element.getBoundingClientRect().top - offset;
    const atBottom =
      window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 2;
    if (atBottom && delta > 0) {
      cleanup();
      return;
    }
    if (Math.abs(delta) <= 2) {
      cleanup();
      return;
    }
    if (attempts >= maxAttempts) {
      cleanup();
      return;
    }
    attempts += 1;
    window.scrollTo({
      top: Math.max(0, window.scrollY + delta),
      behavior: "auto",
    });
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      if (disposed) return;
      const afterDelta = element.getBoundingClientRect().top - offset;
      const nowAtBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      if (
        Math.abs(afterDelta) <= 2 ||
        (nowAtBottom && afterDelta > 0) ||
        attempts >= maxAttempts
      ) {
        cleanup();
      } else {
        scheduleFallback();
      }
    });
  };

  const scheduleFallback = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    timerId = window.setTimeout(recalibrate, 420);
  };

  const onScrollEnd = () => {
    recalibrate();
  };

  const onScroll = () => {
    scheduleFallback();
  };

  const onUserCancel = () => {
    cleanup();
  };

  cancelActiveRecalibration = cleanup;
  window.addEventListener("scrollend", onScrollEnd, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("wheel", onUserCancel, { passive: true, once: true });
  window.addEventListener("touchstart", onUserCancel, {
    passive: true,
    once: true,
  });
  window.addEventListener("pointerdown", onUserCancel, {
    passive: true,
    once: true,
  });
  window.addEventListener("keydown", onUserCancel, {
    passive: true,
    once: true,
  });
  scheduleFallback();
}
