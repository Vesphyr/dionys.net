import { registerPageScript } from "./page-lifecycle.ts";

function updateReadingProgress(): void {
  const progress = document.getElementById("reading-progress");
  if (!progress) return;

  const scrollTop = window.scrollY;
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
    updateReadingProgress();
    window.addEventListener("scroll", updateReadingProgress, { passive: true });
    window.addEventListener("resize", updateReadingProgress);

    return () => {
      window.removeEventListener("scroll", updateReadingProgress);
      window.removeEventListener("resize", updateReadingProgress);
    };
  },
});
