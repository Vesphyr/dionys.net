import { findActiveHeadingIndex } from "../utils/toc-utils";
import { registerPageScript } from "./page-lifecycle.ts";

const HEADER_SCROLL_OFFSET = 88;
const ACTIVE_HEADING_OFFSET = 150;
const MOBILE_INLINE_HIDE_BOTTOM = 72;
const FALLBACK_FAB_SCROLL_Y = 320;

function decodeHashId(href: string): string {
  if (!href.startsWith("#")) return "";
  const raw = href.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function scrollToHeadingById(id: string): void {
  const element = id ? document.getElementById(id) : null;
  if (!element) return;
  const top = Math.max(
    0,
    element.getBoundingClientRect().top + window.scrollY - HEADER_SCROLL_OFFSET,
  );
  const behavior: ScrollBehavior = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches
    ? "auto"
    : "smooth";
  window.scrollTo({ top, behavior });
  window.history.replaceState(window.history.state, "", `#${id}`);
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.getClientRects().length > 0);
}

registerPageScript("mobile-toc", {
  shouldRun() {
    return (
      document.querySelector(".mobile-toc") !== null ||
      document.getElementById("mobile-toc-fab") !== null
    );
  },
  init() {
    const cleanups: Array<() => void> = [];
    const inlineToc = document.querySelector<HTMLDetailsElement>(".mobile-toc");
    const fab = document.getElementById("mobile-toc-fab");
    const drawer = document.getElementById("mobile-toc-drawer");
    const sheet = drawer?.querySelector<HTMLElement>(".mobile-toc-sheet");
    const backdrop = drawer?.querySelector<HTMLElement>(
      "[data-mobile-toc-backdrop]",
    );
    const closeBtn = drawer?.querySelector<HTMLButtonElement>(
      "[data-mobile-toc-close]",
    );
    const listNav = drawer?.querySelector<HTMLElement>(
      "[data-mobile-toc-list]",
    );

    if (inlineToc) {
      const onInlineClick = (event: MouseEvent) => {
        const link = (
          event.target as Element | null
        )?.closest<HTMLAnchorElement>("a[data-mobile-toc-link]");
        if (!link) return;
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          inlineToc.open = false;
          return;
        }
        const id = decodeHashId(link.getAttribute("href") || "");
        inlineToc.open = false;
        const element = id ? document.getElementById(id) : null;
        if (!element) return;
        event.preventDefault();
        scrollToHeadingById(id);
      };
      inlineToc.addEventListener("click", onInlineClick);
      cleanups.push(() =>
        inlineToc.removeEventListener("click", onInlineClick),
      );
    }

    if (fab && drawer && sheet && listNav) {
      const drawerLinks = Array.from(
        listNav.querySelectorAll<HTMLAnchorElement>(
          "a[data-mobile-drawer-toc-link]",
        ),
      );
      const matchedPairs = drawerLinks
        .map((link) => {
          const id =
            link.getAttribute("data-heading-id") ||
            decodeHashId(link.getAttribute("href") || "");
          const heading = id ? document.getElementById(id) : null;
          return heading ? { link, heading, id } : null;
        })
        .filter(
          (
            pair,
          ): pair is {
            link: HTMLAnchorElement;
            heading: HTMLElement;
            id: string;
          } => pair !== null,
        );

      let isOpen = false;
      let fabVisible: boolean | null = null;
      let rafId: number | null = null;
      let savedOverflow = "";

      const setFabVisibility = (visible: boolean) => {
        if (visible === fabVisible) return;
        fabVisible = visible;
        if (!visible && document.activeElement === fab) {
          fab.blur();
        }
        fab.classList.toggle("is-hidden", !visible);
        fab.setAttribute("aria-hidden", String(!visible));
        fab.tabIndex = visible ? 0 : -1;
      };

      const shouldShowFab = (): boolean => {
        if (isOpen) return false;
        if (window.innerWidth >= 1024) return false;
        if (inlineToc && inlineToc.getClientRects().length > 0) {
          return (
            inlineToc.getBoundingClientRect().bottom < MOBILE_INLINE_HIDE_BOTTOM
          );
        }
        return window.scrollY > FALLBACK_FAB_SCROLL_Y;
      };

      const updateFabVisibility = () => {
        setFabVisibility(shouldShowFab());
      };

      const scheduleFabUpdate = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          updateFabVisibility();
        });
      };

      const syncActiveHeading = (): HTMLAnchorElement | null => {
        if (matchedPairs.length === 0) return null;
        const headings = matchedPairs.map((pair) => pair.heading);
        let activeIdx = findActiveHeadingIndex(headings, ACTIVE_HEADING_OFFSET);
        if (
          window.scrollY > 0 &&
          window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight - 24
        ) {
          activeIdx = matchedPairs.length - 1;
        }
        matchedPairs.forEach((pair, idx) => {
          const isActive = idx === activeIdx;
          pair.link.classList.toggle("is-active", isActive);
          if (isActive) {
            pair.link.setAttribute("aria-current", "location");
          } else {
            pair.link.removeAttribute("aria-current");
          }
        });
        return activeIdx >= 0 ? matchedPairs[activeIdx].link : null;
      };

      const closeDrawer = (restoreFocus = true) => {
        if (!isOpen) return;
        isOpen = false;
        drawer.dataset.open = "false";
        drawer.hidden = true;
        fab.setAttribute("aria-expanded", "false");
        document.body.style.overflow = savedOverflow;
        updateFabVisibility();
        if (restoreFocus && fabVisible) {
          fab.focus({ preventScroll: true });
        }
      };

      const openDrawer = () => {
        if (isOpen || window.innerWidth >= 1024) return;
        isOpen = true;
        savedOverflow = document.body.style.overflow;
        drawer.hidden = false;
        drawer.dataset.open = "true";
        fab.setAttribute("aria-expanded", "true");
        document.body.style.overflow = "hidden";
        setFabVisibility(false);

        const activeLink = syncActiveHeading();
        if (activeLink) {
          const targetTop =
            activeLink.offsetTop -
            listNav.clientHeight / 2 +
            activeLink.offsetHeight / 2;
          listNav.scrollTop = Math.max(0, targetTop);
        }
        (closeBtn ?? activeLink ?? sheet).focus({ preventScroll: true });
      };

      const onFabClick = () => {
        openDrawer();
      };

      const onCloseClick = () => {
        closeDrawer(true);
      };

      const onBackdropClick = () => {
        closeDrawer(true);
      };

      const onDrawerListClick = (event: MouseEvent) => {
        const link = (
          event.target as Element | null
        )?.closest<HTMLAnchorElement>("a[data-mobile-drawer-toc-link]");
        if (!link) return;
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          closeDrawer(false);
          return;
        }
        const id =
          link.getAttribute("data-heading-id") ||
          decodeHashId(link.getAttribute("href") || "");
        const element = id ? document.getElementById(id) : null;
        closeDrawer(false);
        if (!element) return;
        event.preventDefault();
        scrollToHeadingById(id);
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (!isOpen) return;
        if (event.key === "Escape") {
          event.preventDefault();
          closeDrawer(true);
          return;
        }
        if (event.key === "Tab") {
          const focusables = getFocusableElements(sheet);
          if (focusables.length === 0) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active = document.activeElement as HTMLElement | null;
          if (event.shiftKey) {
            if (!active || !sheet.contains(active) || active === first) {
              event.preventDefault();
              last.focus();
            }
          } else if (!active || !sheet.contains(active) || active === last) {
            event.preventDefault();
            first.focus();
          }
        }
      };

      const onResize = () => {
        if (isOpen && window.innerWidth >= 1024) {
          closeDrawer(false);
          return;
        }
        scheduleFabUpdate();
      };

      updateFabVisibility();
      fab.addEventListener("click", onFabClick);
      closeBtn?.addEventListener("click", onCloseClick);
      backdrop?.addEventListener("click", onBackdropClick);
      listNav.addEventListener("click", onDrawerListClick);
      document.addEventListener("keydown", onKeyDown);
      window.addEventListener("scroll", scheduleFabUpdate, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });

      cleanups.push(() => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (isOpen) {
          drawer.dataset.open = "false";
          drawer.hidden = true;
          fab.setAttribute("aria-expanded", "false");
          document.body.style.overflow = savedOverflow;
          isOpen = false;
        } else {
          document.body.style.overflow = "";
        }
        fab.removeEventListener("click", onFabClick);
        closeBtn?.removeEventListener("click", onCloseClick);
        backdrop?.removeEventListener("click", onBackdropClick);
        listNav.removeEventListener("click", onDrawerListClick);
        document.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("scroll", scheduleFabUpdate);
        window.removeEventListener("resize", onResize);
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  },
});
