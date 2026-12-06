import { getHueUI, setHueUI } from "../utils/setting-utils";

const HUE_CYCLE = [335, 32, 272];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  ) {
    return true;
  }
  return Boolean(target.closest("input, textarea, select, [contenteditable]"));
}

function getModal(): HTMLElement | null {
  return document.getElementById("shortcut-help-modal");
}

function isModalOpen(): boolean {
  const modal = getModal();
  return Boolean(modal && !modal.classList.contains("hidden"));
}

function setModalOpen(open: boolean): void {
  const modal = getModal();
  if (!modal) return;
  modal.classList.toggle("hidden", !open);
  modal.classList.toggle("flex", open);
}

function cycleThemeHue(): void {
  const current = getHueUI();
  const idx = HUE_CYCLE.indexOf(current);
  const nextHue = HUE_CYCLE[(idx + 1) % HUE_CYCLE.length];
  const segment = document.querySelector<HTMLButtonElement>(
    `#display-setting .color-segment[style*="--hue: ${nextHue}"]`,
  );
  if (segment) {
    segment.click();
    return;
  }
  setHueUI(nextHue);
}

export function initKeyboardShortcuts(): void {
  if (
    (window as Window & { __dionysShortcutsBound?: boolean })
      .__dionysShortcutsBound
  ) {
    return;
  }
  (
    window as Window & { __dionysShortcutsBound?: boolean }
  ).__dionysShortcutsBound = true;

  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("#shortcut-help-trigger")) {
      setModalOpen(true);
      return;
    }
    if (target.closest("#shortcut-help-close")) {
      setModalOpen(false);
      return;
    }
    const modal = getModal();
    if (modal && target === modal) {
      setModalOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "Escape") {
      if (isModalOpen()) {
        setModalOpen(false);
        return;
      }
      const panel = document.getElementById("display-setting");
      if (panel && !panel.classList.contains("float-panel-closed")) {
        document.getElementById("display-settings-switch")?.click();
      }
      return;
    }

    if (isTypingTarget(event.target)) return;

    if (event.key === "?") {
      event.preventDefault();
      setModalOpen(!isModalOpen());
      return;
    }

    if (isModalOpen() || event.shiftKey) return;

    const key = event.key.toLowerCase();
    if (key === "m") {
      document.getElementById("music-play-btn")?.click();
      return;
    }

    if (key === "c") {
      cycleThemeHue();
      return;
    }

    if (event.key === "ArrowLeft") {
      const prev = document.getElementById("post-nav-next");
      if (prev instanceof HTMLAnchorElement && prev.href) {
        prev.click();
      }
      return;
    }

    if (event.key === "ArrowRight") {
      const next = document.getElementById("post-nav-prev");
      if (next instanceof HTMLAnchorElement && next.href) {
        next.click();
      }
    }
  });
}
