import { registerPageScript } from "./page-lifecycle.ts";

const TOC_STORAGE_KEY = "dionys:toc-collapsed";

function getStoredCollapsed(): boolean {
  try {
    const val = localStorage.getItem(TOC_STORAGE_KEY);
    if (val === "false") return false;
  } catch {
    // Ignore storage errors in private browsing.
  }
  return true;
}

function setStoredCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(TOC_STORAGE_KEY, String(collapsed));
  } catch {
    // Ignore storage errors in private browsing.
  }
}

function applyTocState(collapsed: boolean): void {
  const grid = document.getElementById("main-grid");
  const expandBtn = document.getElementById("toc-expand-btn");
  if (grid && grid.dataset.isPostPage === "true") {
    grid.setAttribute("data-toc-collapsed", String(collapsed));
  }
  if (expandBtn) {
    expandBtn.classList.toggle("is-visible", collapsed);
    expandBtn.setAttribute("aria-expanded", String(!collapsed));
  }
}

registerPageScript("toc-collapse", {
  shouldRun() {
    const grid = document.getElementById("main-grid");
    return (
      grid?.dataset.isPostPage === "true" &&
      document.getElementById("toc-expand-btn") !== null
    );
  },
  init() {
    const expandBtn = document.getElementById("toc-expand-btn");
    const collapseBtn = document.getElementById("toc-collapse-btn");

    applyTocState(getStoredCollapsed());

    const handleExpand = () => {
      setStoredCollapsed(false);
      applyTocState(false);
    };

    const handleCollapse = () => {
      setStoredCollapsed(true);
      applyTocState(true);
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (
        event.key !== "t" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (window.innerWidth < 1024) return;
      const nextCollapsed = !getStoredCollapsed();
      setStoredCollapsed(nextCollapsed);
      applyTocState(nextCollapsed);
    };

    expandBtn?.addEventListener("click", handleExpand);
    collapseBtn?.addEventListener("click", handleCollapse);
    document.addEventListener("keydown", handleKeydown);

    return () => {
      expandBtn?.removeEventListener("click", handleExpand);
      collapseBtn?.removeEventListener("click", handleCollapse);
      document.removeEventListener("keydown", handleKeydown);
    };
  },
});
