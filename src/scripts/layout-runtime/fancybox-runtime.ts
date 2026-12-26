import type { Fancybox as FancyboxType } from "@fancyapps/ui";

const ARTICLE_IMAGES_SELECTOR = ".custom-md img";
const GALLERY_SELECTOR = "[data-fancybox]";

let boundBody: HTMLElement | null = null;
let loadedFancybox: typeof FancyboxType | null = null;
let fancyboxLoadPromise: Promise<typeof FancyboxType> | null = null;
let isOpening = false;

type FancyboxBind = (
  container: HTMLElement | null,
  selector: string,
  options?: unknown,
) => void;

declare global {
  interface Window {
    __fancyboxNavBound?: boolean;
    __fancyboxClickBound?: boolean;
  }
}

function getFancyboxConfig() {
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    Thumbs: { autoStart: true, showOnStart: "yes" },
    Toolbar: {
      display: {
        left: ["infobar"],
        middle: [
          "zoomIn",
          "zoomOut",
          "toggle1to1",
          "rotateCCW",
          "rotateCW",
          "flipX",
          "flipY",
        ],
        right: ["slideshow", "thumbs", "close"],
      },
    },
    animated: !prefersReducedMotion,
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
    } as const,
    fitToView: true,
    preload: 3,
    infinite: true,
    Panzoom: { maxScale: 3, minScale: 1 },
  };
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
  const config = getFancyboxConfig();
  const bindFancybox = Fancybox.bind as unknown as FancyboxBind;

  // Astro View Transitions 每次切页都会替换 document.body，需在当前 body 上同步重绑并先解绑防重
  Fancybox.unbind(targetBody, ARTICLE_IMAGES_SELECTOR);
  bindFancybox(targetBody, ARTICLE_IMAGES_SELECTOR, {
    ...config,
    groupAll: true,
    Carousel: {
      transition: "slide",
    },
  });

  Fancybox.unbind(targetBody, GALLERY_SELECTOR);
  bindFancybox(targetBody, GALLERY_SELECTOR, config);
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

    const instance = Fancybox.fromTriggerEl(triggerEl);
    if (!instance) {
      Fancybox.fromNodes([triggerEl], getFancyboxConfig());
    }
  } catch {
    // Ignore transient import failure so the page remains usable.
  } finally {
    isOpening = false;
  }
}

export function initFancybox(): void {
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
    }
  }
}
