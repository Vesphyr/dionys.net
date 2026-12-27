import { initArcaneMagic } from "./layout-runtime/arcane-magic";
import { triggerConstructivismAssembly } from "./layout-runtime/art-scenes/constructivism";
import { initFancybox } from "./layout-runtime/fancybox-runtime";
import { initGoldDustBackground } from "./layout-runtime/gold-dust-bg";
import { initMediaMasonry } from "./layout-runtime/media-masonry";
import { initMusicPlayerLauncher } from "./music-player/lazy-loader";
import { registerPageScript } from "./page-lifecycle.ts";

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

declare global {
  interface Window {
    __layoutRuntimeBound?: boolean;
  }
}

registerWidgetLayoutElement();

// ClientRouter re-executes module scripts on every in-site navigation, so
// astro:after-swap must be registered exactly once.
if (!window.__layoutRuntimeBound) {
  window.__layoutRuntimeBound = true;
  document.addEventListener("astro:after-swap", () => {
    triggerConstructivismAssembly();
  });
}

registerPageScript("layout-persistent-shell", {
  init() {
    initGoldDustBackground();
    initArcaneMagic();
    initMusicPlayerLauncher();
  },
});

registerPageScript("fancybox-runtime", {
  init() {
    return initFancybox();
  },
});

registerPageScript("media-masonry", {
  shouldRun() {
    return document.querySelector(".custom-md .md-media-grid") !== null;
  },
  init() {
    return initMediaMasonry();
  },
});
