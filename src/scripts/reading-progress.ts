import { registerPageScript } from "./page-lifecycle.ts";

function updateReadingProgress(): void {
  const progress = document.getElementById("reading-progress");
  if (!progress) return;

  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
  const scrollHeight =
    document.documentElement.scrollHeight - window.innerHeight;
  const percent =
    scrollHeight > 0
      ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100))
      : 0;
  progress.style.width = `${percent}%`;
}

registerPageScript("reading-progress", {
  shouldRun() {
    return document.getElementById("reading-progress") !== null;
  },
  init() {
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
    };
  },
});
