import { initArcaneMagic } from "./layout-runtime/arcane-magic";
import { triggerConstructivismAssembly } from "./layout-runtime/art-scenes/constructivism";
import { initFancybox } from "./layout-runtime/fancybox-runtime";
import { initGoldDustBackground } from "./layout-runtime/gold-dust-bg";
import { initMediaMasonry } from "./layout-runtime/media-masonry";
import { initMusicPlayerLauncher } from "./music-player/lazy-loader";

function registerWidgetLayoutElement(): void {
  if (customElements.get("widget-layout")) return;

  class WidgetLayout extends HTMLElement {
    connectedCallback() {
      if (this.dataset.widgetLayoutReady === "true") return;
      this.dataset.widgetLayoutReady = "true";
      if (this.dataset.isCollapsed !== "true") return;

      const id = this.dataset.id;
      if (!id) return;

      const btn = this.querySelector(".expand-btn");
      const wrapper = this.querySelector(`#${CSS.escape(id)}`);
      if (!(btn instanceof HTMLElement) || !(wrapper instanceof HTMLElement)) {
        return;
      }

      btn.addEventListener(
        "click",
        () => {
          wrapper.classList.remove("collapsed");
          btn.querySelector("button")?.setAttribute("aria-expanded", "true");
          btn.classList.add("hidden");
        },
        { once: true },
      );
    }
  }

  customElements.define("widget-layout", WidgetLayout);
}

function runOnDocumentReady(callback: () => void | Promise<void>) {
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        void callback();
      },
      { once: true },
    );
    return;
  }
  void callback();
}

declare global {
  interface Window {
    __layoutRuntimeBound?: boolean;
  }
}

registerWidgetLayoutElement();

let pageLoadHandled = false;
let lastInitBody: HTMLElement | null = null;

function reinitPageFeatures() {
  if (document.body && lastInitBody === document.body) {
    return;
  }
  lastInitBody = document.body;
  initGoldDustBackground();
  initArcaneMagic();
  initFancybox();
  initMediaMasonry();
  initMusicPlayerLauncher();
}

// ClientRouter re-executes module scripts on every in-site navigation, so
// document/window listeners must be registered exactly once — otherwise they
// accumulate and fire N times per event after N navigations.
if (!window.__layoutRuntimeBound) {
  window.__layoutRuntimeBound = true;
  document.addEventListener("astro:after-swap", () => {
    triggerConstructivismAssembly();
  });
  document.addEventListener("astro:page-load", () => {
    pageLoadHandled = true;
    reinitPageFeatures();
  });
}

runOnDocumentReady(() => {
  if (!pageLoadHandled) {
    reinitPageFeatures();
  }
});
