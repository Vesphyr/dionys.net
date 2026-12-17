import type { Fancybox as FancyboxType } from "@fancyapps/ui";

const ARTICLE_IMAGES_SELECTOR = ".custom-md img, #post-cover img";
const GALLERY_SELECTOR = "[data-fancybox]";
const FANCYBOX_CLICK_SELECTOR =
  "[data-fancybox], .custom-md img, #post-cover img";

let Fancybox: typeof FancyboxType | null = null;
let loadPromise: Promise<typeof FancyboxType> | null = null;
let boundBody: HTMLElement | null = null;
let replayingClick = false;

type FancyboxBind = (
  container: HTMLElement | null,
  selector: string,
  options?: unknown,
) => void;

declare global {
  interface Window {
    __fancyboxNavBound?: boolean;
    __fancyboxEarlyClickBound?: boolean;
    __fancyboxWarmupBound?: boolean;
  }
}

function persistFancyboxStylesheet(): void {
  document
    .querySelectorAll<HTMLLinkElement>(
      'head link[rel="stylesheet"][href*="fancybox"]',
    )
    .forEach((link) => {
      if (!link.hasAttribute("data-astro-transition-persist")) {
        link.setAttribute("data-astro-transition-persist", "fancybox-css");
      }
    });
}

async function loadFancybox(): Promise<typeof FancyboxType> {
  if (Fancybox) return Fancybox;
  if (!loadPromise) {
    loadPromise = Promise.all([
      import("@fancyapps/ui"),
      import("@fancyapps/ui/dist/fancybox/fancybox.css"),
    ])
      .then(([mod]) => {
        Fancybox = mod.Fancybox;
        persistFancyboxStylesheet();
        return Fancybox;
      })
      .catch((error) => {
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise;
}

export function preloadFancybox(): void {
  if (Fancybox) return;
  void loadFancybox().catch(() => {});
}

const COMMON_FANCYBOX_CONFIG = {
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
  animated: true,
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
  caption: false,
};

function bindOnBody(
  targetBody: HTMLElement,
  fancybox: typeof FancyboxType,
): void {
  if (boundBody === targetBody) return;

  if (!window.__fancyboxNavBound) {
    window.__fancyboxNavBound = true;
    document.addEventListener("astro:before-preparation", () => {
      Fancybox?.close();
    });
  }

  const bindFancybox = fancybox.bind as unknown as FancyboxBind;

  // Astro View Transitions 每次切页都会替换 document.body，需在当前 body 上重新绑定并先解绑防重
  fancybox.unbind(targetBody, ARTICLE_IMAGES_SELECTOR);
  bindFancybox(targetBody, ARTICLE_IMAGES_SELECTOR, {
    ...COMMON_FANCYBOX_CONFIG,
    groupAll: true,
    Carousel: {
      transition: "slide",
    },
  });

  fancybox.unbind(targetBody, GALLERY_SELECTOR);
  bindFancybox(targetBody, GALLERY_SELECTOR, COMMON_FANCYBOX_CONFIG);
  boundBody = targetBody;
}

export function setupFancyboxEarlyClick(): void {
  if (!window.__fancyboxWarmupBound) {
    window.__fancyboxWarmupBound = true;
    const isDetailHref = (anchor: HTMLAnchorElement) => {
      try {
        const url = new URL(anchor.href, window.location.origin);
        return (
          url.origin === window.location.origin &&
          /^\/(?:posts|albums)\/.+/.test(url.pathname)
        );
      } catch {
        return false;
      }
    };

    const warmFromEvent = (event: Event) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>(
              'a[href^="/posts/"], a[href^="/albums/"]',
            )
          : null;
      if (anchor && isDetailHref(anchor)) {
        preloadFancybox();
      }
    };

    document.addEventListener("pointerenter", warmFromEvent, {
      capture: true,
      passive: true,
    });
    document.addEventListener("focusin", warmFromEvent, {
      capture: true,
      passive: true,
    });
    document.addEventListener("astro:before-preparation", (event) => {
      const to = (event as Event & { to?: URL }).to;
      if (to && /^\/(?:posts|albums)\/.+/.test(to.pathname)) {
        preloadFancybox();
      }
    });

    const idleWindow = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
    };
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleWindow.requestIdleCallback(preloadFancybox, { timeout: 1500 });
    } else {
      window.setTimeout(preloadFancybox, 800);
    }
  }

  if (window.__fancyboxEarlyClickBound) return;
  window.__fancyboxEarlyClickBound = true;

  // 使用捕获阶段优先拦截：在 Astro ClientRouter 处理 <a href="*.webp"> 前截断默认跳转
  document.addEventListener(
    "click",
    (event) => {
      if (replayingClick || boundBody === document.body) return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(FANCYBOX_CLICK_SELECTOR)
          : null;
      if (!target) return;

      event.preventDefault();
      event.stopPropagation();

      void initFancybox().then(() => {
        if (boundBody !== document.body || !target.isConnected) return;
        Fancybox?.fromTriggerEl(target);
        if (Fancybox?.getInstance()) return;
        replayingClick = true;
        try {
          target.click();
        } finally {
          replayingClick = false;
        }
      });
    },
    { capture: true },
  );
}

export async function initFancybox(): Promise<void> {
  const hasImages =
    document.querySelector(ARTICLE_IMAGES_SELECTOR) ||
    document.querySelector(GALLERY_SELECTOR);
  if (!hasImages) return;

  const targetBody = document.body;
  if (boundBody === targetBody) return;

  if (Fancybox) {
    bindOnBody(targetBody, Fancybox);
    return;
  }

  const fancybox = await loadFancybox();
  if (!fancybox || document.body !== targetBody) return;

  bindOnBody(targetBody, fancybox);
}
