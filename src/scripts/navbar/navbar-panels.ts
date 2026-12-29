import {
  getConstructMode,
  toggleConstructMode,
} from "../../utils/setting-utils";
import { registerPageScript } from "../page-lifecycle.ts";

function syncToggleButton(btn: HTMLElement | null): void {
  if (!btn) return;
  const mode = getConstructMode();
  const isDay = mode === "day";
  const title = isDay
    ? "当前骨白海报昼版，点击切换至炭灰夜版"
    : "当前炭灰夜版，点击切换至骨白海报昼版";
  btn.setAttribute("aria-pressed", String(isDay));
  btn.setAttribute("aria-label", title);
  btn.setAttribute("title", title);
  btn.dataset.mode = mode;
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

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  },
});
