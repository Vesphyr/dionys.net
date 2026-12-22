import {
  getConstructMode,
  toggleConstructMode,
} from "../../utils/setting-utils";
import { registerPageScript } from "../page-lifecycle.ts";

function syncToggleButton(btn: HTMLElement | null): void {
  if (!btn) return;
  const mode = getConstructMode();
  const isDay = mode === "day";
  const currentLabel = isDay ? "昼" : "夜";
  const title = isDay
    ? "当前骨白海报昼版，点击切换至炭灰夜版"
    : "当前炭灰夜版，点击切换至骨白海报昼版";
  btn.setAttribute("aria-pressed", String(isDay));
  btn.setAttribute("aria-label", title);
  btn.setAttribute("title", title);
  btn.dataset.mode = mode;
  const labelEl = btn.querySelector("[data-theme-toggle-label]");
  if (labelEl) {
    labelEl.textContent = currentLabel;
  }
}

registerPageScript("navbar-interactions", {
  shouldRun() {
    return document.getElementById("navbar") !== null;
  },
  init() {
    const cleanups: Array<() => void> = [];

    const toggleBtn = document.getElementById("theme-toggle-btn");
    if (toggleBtn instanceof HTMLElement) {
      syncToggleButton(toggleBtn);

      const handleClick = (event: MouseEvent) => {
        event.preventDefault();
        toggleConstructMode();
        syncToggleButton(toggleBtn);
      };

      toggleBtn.addEventListener("click", handleClick);
      cleanups.push(() => toggleBtn.removeEventListener("click", handleClick));
    }

    const navbar = document.getElementById("navbar");
    if (navbar) {
      let lastScrolled: boolean | null = null;
      let rafId: number | null = null;

      const updateScrolledState = () => {
        const isScrolled = window.scrollY > 18;
        if (isScrolled === lastScrolled) return;
        lastScrolled = isScrolled;
        navbar.dataset.scrolled = isScrolled ? "true" : "false";
      };

      const scheduleScrolledUpdate = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          updateScrolledState();
        });
      };

      updateScrolledState();
      window.addEventListener("scroll", scheduleScrolledUpdate, {
        passive: true,
      });
      cleanups.push(() => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        window.removeEventListener("scroll", scheduleScrolledUpdate);
      });
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  },
});
