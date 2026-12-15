import type { Fancybox as FancyboxType } from "@fancyapps/ui";
let fancyboxSelectors: string[] = [];
let Fancybox: typeof FancyboxType | null = null;
type FancyboxBind = (selector: string, options?: unknown) => void;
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
  if (!fancybox || fancyboxSelectors.length > 0) return;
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
    },
    fitToView: true,
    preload: 3,
    infinite: true,
    Panzoom: { maxScale: 3, minScale: 1 },
    caption: false,
  };
  bindFancybox(articleImagesSelector, {
    ...commonConfig,
    groupAll: true,
    Carousel: {
      transition: "slide",
      preload: 2,
    },
  });
  fancyboxSelectors.push(articleImagesSelector);
  bindFancybox(gallerySelector, commonConfig);
  fancyboxSelectors.push(gallerySelector);
}
