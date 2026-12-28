import { initArcaneMagic } from "./layout-runtime/arcane-magic";
import { initFancybox } from "./layout-runtime/fancybox-runtime";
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

type GoldDustModule = typeof import("./layout-runtime/gold-dust-bg");

declare global {
  interface Window {
    __layoutRuntimeBound?: boolean;
    __goldDustLoadPromise?: Promise<GoldDustModule> | null;
    __goldDustBootScheduled?: boolean;
  }
}

function isMobilePerf(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768
  );
}

function ensureGoldDustLoaded(): Promise<GoldDustModule> | null {
  if (typeof window === "undefined") return null;
  if (!document.getElementById("bg-gold-dust")) return null;
  if (!window.__goldDustLoadPromise) {
    window.__goldDustLoadPromise = import("./layout-runtime/gold-dust-bg")
      .then((mod) => {
        mod.initGoldDustBackground();
        return mod;
      })
      .catch((error) => {
        window.__goldDustLoadPromise = null;
        throw error;
      });
  }
  return window.__goldDustLoadPromise;
}

function scheduleGoldDustBoot(): void {
  if (typeof window === "undefined" || window.__goldDustBootScheduled) return;
  if (!document.getElementById("bg-gold-dust")) return;
  window.__goldDustBootScheduled = true;

  let triggered = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let wakeObserver: MutationObserver | null = null;

  const cleanupTriggers = () => {
    window.removeEventListener("load", onWindowLoad);
    window.removeEventListener("scroll", onInteract);
    window.removeEventListener("pointerdown", onInteract);
    window.removeEventListener("touchstart", onInteract);
    wakeObserver?.disconnect();
    wakeObserver = null;
    if (idleId !== null && "cancelIdleCallback" in window) {
      window.cancelIdleCallback(idleId);
      idleId = null;
    }
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  };

  const triggerLoad = () => {
    if (triggered) return;
    triggered = true;
    cleanupTriggers();
    void ensureGoldDustLoaded()?.catch(() => {});
  };

  const onInteract = () => {
    triggerLoad();
  };

  const scheduleIdle = () => {
    if (triggered) return;
    const mobile = isMobilePerf();
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(
        () => {
          idleId = null;
          triggerLoad();
        },
        { timeout: mobile ? 1000 : 220 },
      );
    } else {
      timerId = window.setTimeout(triggerLoad, mobile ? 320 : 60);
    }
  };

  const onWindowLoad = () => {
    scheduleIdle();
  };

  window.addEventListener("scroll", onInteract, { passive: true, once: true });
  window.addEventListener("pointerdown", onInteract, {
    passive: true,
    once: true,
  });
  window.addEventListener("touchstart", onInteract, {
    passive: true,
    once: true,
  });
  wakeObserver = new MutationObserver(() => {
    triggerLoad();
  });
  wakeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-music-playing"],
  });

  if (isMobilePerf() && document.readyState !== "complete") {
    window.addEventListener("load", onWindowLoad, { once: true });
  } else {
    requestAnimationFrame(scheduleIdle);
  }
}

registerWidgetLayoutElement();

// ClientRouter re-executes module scripts on every in-site navigation, so
// astro:after-swap must be registered exactly once.
if (!window.__layoutRuntimeBound) {
  window.__layoutRuntimeBound = true;
  document.addEventListener("astro:after-swap", () => {
    if (window.__goldDustLoadPromise) {
      void window.__goldDustLoadPromise
        .then((mod) => mod.triggerConstructivismAssembly())
        .catch(() => {});
    } else {
      void ensureGoldDustLoaded()
        ?.then((mod) => mod.triggerConstructivismAssembly())
        .catch(() => {});
    }
  });
}

registerPageScript("layout-persistent-shell", {
  init() {
    scheduleGoldDustBoot();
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
