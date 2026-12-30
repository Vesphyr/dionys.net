import { registerPageScript } from "./page-lifecycle.ts";

const TOC_STORAGE_KEY = "dionys:toc-collapsed";

function getStoredCollapsed(): boolean {
  try {
    const val = localStorage.getItem(TOC_STORAGE_KEY);
    if (val === "false") return false;
    if (val === "true") return true;
  } catch {
    // Ignore storage errors in private browsing.
  }
  return window.innerWidth < 1280;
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
  const collapseBtn = document.getElementById("toc-collapse-btn");
  if (collapsed) {
    delete document.documentElement.dataset.tocPref;
  } else {
    document.documentElement.dataset.tocPref = "open";
  }
  if (grid && grid.dataset.isPostPage === "true") {
    grid.setAttribute("data-toc-collapsed", String(collapsed));
  }
  if (expandBtn) {
    expandBtn.classList.toggle("is-visible", collapsed);
    expandBtn.setAttribute("aria-expanded", String(!collapsed));
    expandBtn.setAttribute("aria-hidden", String(!collapsed));
    expandBtn.tabIndex = collapsed ? 0 : -1;
  }
  if (collapseBtn) {
    collapseBtn.setAttribute("aria-expanded", String(!collapsed));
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
      collapseBtn?.focus();
    };

    const handleCollapse = () => {
      setStoredCollapsed(true);
      applyTocState(true);
      expandBtn?.focus();
    };

    expandBtn?.addEventListener("click", handleExpand);
    collapseBtn?.addEventListener("click", handleCollapse);

    return () => {
      expandBtn?.removeEventListener("click", handleExpand);
      collapseBtn?.removeEventListener("click", handleCollapse);
    };
  },
});
