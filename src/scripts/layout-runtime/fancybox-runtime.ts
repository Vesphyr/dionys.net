import type { Fancybox as FancyboxType, FancyboxOptions } from "@fancyapps/ui";

const ARTICLE_IMAGES_SELECTOR = ".custom-md img";
const GALLERY_SELECTOR = "[data-fancybox]";

let boundBody: HTMLElement | null = null;
let loadedFancybox: typeof FancyboxType | null = null;
let fancyboxLoadPromise: Promise<typeof FancyboxType> | null = null;
let isOpening = false;

declare global {
  interface Window {
    __fancyboxNavBound?: boolean;
    __fancyboxClickBound?: boolean;
  }
}

function getFancyboxConfig(): Partial<FancyboxOptions> {
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    Hash: false,
    fadeEffect: !prefersReducedMotion,
    zoomEffect: !prefersReducedMotion,
    ...(prefersReducedMotion ? { showClass: false, hideClass: false } : {}),
    dragToClose: true,
    keyboard: {
      Escape: "close",
      Delete: "close",
      Backspace: "close",
      PageUp: "next",
      PageDown: "prev",
      ArrowUp: "next",
      ArrowDown: "prev",
      ArrowRight: "next",
      ArrowLeft: "prev",
    },
    Carousel: {
      infinite: true,
      transition: prefersReducedMotion ? false : "slide",
      Thumbs: {
        showOnStart: true,
      },
      Toolbar: {
        display: {
          left: ["counter"],
          middle: [
            "zoomIn",
            "zoomOut",
            "toggle1to1",
            "rotateCCW",
            "rotateCW",
            "flipX",
            "flipY",
          ],
          right: ["autoplay", "thumbs", "close"],
        },
      },
      Zoomable: {
        Panzoom: {
          maxScale: 3,
        },
      },
    },
  };
}

function unbindPreviousBody(Fancybox: typeof FancyboxType): void {
  if (!boundBody) return;
  Fancybox.unbind(boundBody, ARTICLE_IMAGES_SELECTOR);
  Fancybox.unbind(boundBody, GALLERY_SELECTOR);
  boundBody = null;
}

function loadFancybox(): Promise<typeof FancyboxType> {
  if (!fancyboxLoadPromise) {
    fancyboxLoadPromise = Promise.all([
      import("@fancyapps/ui"),
      import("@fancyapps/ui/dist/fancybox/fancybox.css"),
      import("../../styles/fancybox-custom.css"),
    ])
      .then(([mod]) => {
        loadedFancybox = mod.Fancybox;
        return mod.Fancybox;
      })
      .catch((error) => {
        fancyboxLoadPromise = null;
        throw error;
      });
  }
  return fancyboxLoadPromise;
}

function bindBody(
  Fancybox: typeof FancyboxType,
  targetBody: HTMLElement,
): void {
  if (boundBody === targetBody) return;
  unbindPreviousBody(Fancybox);

  const config = getFancyboxConfig();

  // Astro View Transitions 每次切页都会替换 document.body，需在当前 body 上重绑并提前解绑旧 body 防泄漏
  Fancybox.unbind(targetBody, ARTICLE_IMAGES_SELECTOR);
  Fancybox.bind(targetBody, ARTICLE_IMAGES_SELECTOR, {
    ...config,
    groupAll: true,
  });

  Fancybox.unbind(targetBody, GALLERY_SELECTOR);
  Fancybox.bind(targetBody, GALLERY_SELECTOR, config);
  boundBody = targetBody;
}

async function handleLazyFancyboxClick(event: MouseEvent): Promise<void> {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const target = event.target;
  if (!(target instanceof Element)) return;

  const triggerEl =
    target.closest<HTMLElement>(GALLERY_SELECTOR) ??
    target.closest<HTMLImageElement>(ARTICLE_IMAGES_SELECTOR);
  if (!triggerEl) return;

  const clickBody = document.body;
  if (boundBody === clickBody) return;

  event.preventDefault();
  event.stopPropagation();

  if (isOpening) return;
  isOpening = true;

  try {
    const Fancybox = await loadFancybox();
    if (document.body !== clickBody || !triggerEl.isConnected) return;

    bindBody(Fancybox, clickBody);
    window.dispatchEvent(
      new CustomEvent("dionys:overlay-open", {
        detail: { source: "fancybox" },
      }),
    );

    // @fancyapps/ui v6 init() returns undefined despite its .d.ts signature; check getInstance() to avoid opening a duplicate dialog.
    Fancybox.fromTriggerEl(triggerEl);
    if (!Fancybox.getInstance()) {
      Fancybox.fromNodes([triggerEl], getFancyboxConfig());
    }
  } catch {
    const fallbackUrl =
      triggerEl.getAttribute("href") ||
      triggerEl.getAttribute("data-src") ||
      triggerEl.getAttribute("src");
    if (fallbackUrl && /^(\/|https?:\/\/)/i.test(fallbackUrl)) {
      window.open(fallbackUrl, "_blank", "noopener,noreferrer");
    }
  } finally {
    isOpening = false;
  }
}

export function initFancybox(): () => void {
  if (!window.__fancyboxNavBound) {
    window.__fancyboxNavBound = true;
    document.addEventListener("astro:before-preparation", () => {
      loadedFancybox?.close();
    });
  }

  if (!window.__fancyboxClickBound) {
    window.__fancyboxClickBound = true;
    document.addEventListener(
      "click",
      (event) => {
        void handleLazyFancyboxClick(event);
      },
      { capture: true },
    );
  }

  // If Fancybox is already loaded (e.g., user opened a photo on a previous page),
  // keep the current body bound after View Transitions without triggering an initial download.
  if (loadedFancybox && boundBody !== document.body) {
    const hasImages =
      document.querySelector(ARTICLE_IMAGES_SELECTOR) ||
      document.querySelector(GALLERY_SELECTOR);
    if (hasImages) {
      bindBody(loadedFancybox, document.body);
    } else if (boundBody) {
      unbindPreviousBody(loadedFancybox);
    }
  }

  return () => {
    if (loadedFancybox) {
      unbindPreviousBody(loadedFancybox);
    }
  };
}
