import type { Fancybox as FancyboxType } from "@fancyapps/ui";

let Fancybox: typeof FancyboxType | null = null;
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

export async function initFancybox(): Promise<void> {
  const articleImagesSelector = ".custom-md img, #post-cover img";
  const gallerySelector = "[data-fancybox]";
  const hasImages =
    document.querySelector(articleImagesSelector) ||
    document.querySelector(gallerySelector);
  if (!hasImages) return;

  if (!Fancybox) {
    const mod = await import("@fancyapps/ui");
    Fancybox = mod.Fancybox;
    void import("@fancyapps/ui/dist/fancybox/fancybox.css");
  }
  const fancybox = Fancybox;
  if (!fancybox) return;

  if (!window.__fancyboxNavBound) {
    window.__fancyboxNavBound = true;
    document.addEventListener("astro:before-preparation", () => {
      Fancybox?.close();
    });
  }

  const bindFancybox = fancybox.bind as unknown as FancyboxBind;
  const commonConfig = {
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

  // Astro View Transitions 每次切页都会替换 document.body，需在当前 body 上重新绑定并先解绑防重
  fancybox.unbind(document.body, articleImagesSelector);
  bindFancybox(document.body, articleImagesSelector, {
    ...commonConfig,
    groupAll: true,
    Carousel: {
      transition: "slide",
    },
  });

  fancybox.unbind(document.body, gallerySelector);
  bindFancybox(document.body, gallerySelector, commonConfig);
}
