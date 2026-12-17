import { Fancybox } from "@fancyapps/ui";

const ARTICLE_IMAGES_SELECTOR = ".custom-md img, #post-cover img";
const GALLERY_SELECTOR = "[data-fancybox]";

let boundBody: HTMLElement | null = null;

type FancyboxBind = (
  container: HTMLElement | null,
  selector: string,
  options?: unknown,
) => void;

declare global {
  interface Window {
    __fancyboxNavBound?: boolean;
  }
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

export function initFancybox(): void {
  const hasImages =
    document.querySelector(ARTICLE_IMAGES_SELECTOR) ||
    document.querySelector(GALLERY_SELECTOR);
  if (!hasImages) return;

  const targetBody = document.body;
  if (boundBody === targetBody) return;

  if (!window.__fancyboxNavBound) {
    window.__fancyboxNavBound = true;
    document.addEventListener("astro:before-preparation", () => {
      Fancybox.close();
    });
  }

  const bindFancybox = Fancybox.bind as unknown as FancyboxBind;

  // Astro View Transitions 每次切页都会替换 document.body，需在当前 body 上同步重绑并先解绑防重
  Fancybox.unbind(targetBody, ARTICLE_IMAGES_SELECTOR);
  bindFancybox(targetBody, ARTICLE_IMAGES_SELECTOR, {
    ...COMMON_FANCYBOX_CONFIG,
    groupAll: true,
    Carousel: {
      transition: "slide",
    },
  });

  Fancybox.unbind(targetBody, GALLERY_SELECTOR);
  bindFancybox(targetBody, GALLERY_SELECTOR, COMMON_FANCYBOX_CONFIG);
  boundBody = targetBody;
}
