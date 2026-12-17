import { registerPageScript } from "./page-lifecycle.ts";

let lastPercent = -1;
let lastDimmed: boolean | null = null;

function isReadingDimPage(): boolean {
  return (
    document.querySelector(
      '#main-grid[data-is-post-page="true"], .about-page-card',
    ) !== null
  );
}

function syncReadingDim(scrollTop: number): void {
  const nextDimmed = isReadingDimPage()
    ? lastDimmed
      ? scrollTop > 90
      : scrollTop >= 180
    : false;
  if (nextDimmed === lastDimmed) return;
  lastDimmed = nextDimmed;

  if (nextDimmed) {
    document.documentElement.setAttribute("data-reading-dim", "true");
  } else {
    document.documentElement.removeAttribute("data-reading-dim");
  }
}

function updateReadingProgress(): void {
  const progress = document.getElementById("reading-progress");
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
  syncReadingDim(scrollTop);

  if (!progress) return;

  const scrollHeight =
    document.documentElement.scrollHeight - window.innerHeight;
  const rawPercent =
    scrollHeight > 0
      ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100))
      : 0;
  const percent = Math.round(rawPercent * 100) / 100;
  if (percent === lastPercent) return;
  lastPercent = percent;

  progress.style.transform = `translate3d(${percent - 100}%, 0, 0)`;
  progress.style.opacity = percent > 0.1 ? "1" : "0";
}

registerPageScript("reading-progress", {
  shouldRun() {
    return document.getElementById("reading-progress") !== null;
  },
  init() {
    lastPercent = -1;
    lastDimmed = null;
    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateReadingProgress();
      });
    };

    updateReadingProgress();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("scrollend", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(scheduleUpdate);
      resizeObserver.observe(document.documentElement);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("scrollend", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      resizeObserver?.disconnect();
      document.documentElement.removeAttribute("data-reading-dim");
      lastDimmed = null;
    };
  },
});
