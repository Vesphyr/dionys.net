import { initArcaneMagic } from "./layout-runtime/arcane-magic";
import { triggerConstructivismAssembly } from "./layout-runtime/art-scenes/constructivism";
import { initFancybox } from "./layout-runtime/fancybox-runtime";
import { initGoldDustBackground } from "./layout-runtime/gold-dust-bg";
import { initMediaMasonry } from "./layout-runtime/media-masonry";
import { initializePanelManager } from "./panel-init";

const MOBILE_UA = /Android|iPhone|iPad|iPod|HarmonyOS|Mobile/i;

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
          btn.classList.add("hidden");
        },
        { once: true },
      );
    }
  }

  customElements.define("widget-layout", WidgetLayout);
}

/**
 * QQ 等应用协议链接在桌面端与移动端的 scheme 不同，无法用同一个 href 覆盖两端：
 * 桌面走 tencent://（唤起客户端），移动端需 mqqapi://（直接打开资料卡）。
 * 使用文档级事件委托并在根元素做幂等标记，确保 Astro View Transitions 切页后仍有效且不重复绑定。
 */
function bindMobileUrlLinks(): void {
  if (document.documentElement.dataset.mobileUrlBound) return;
  document.documentElement.dataset.mobileUrlBound = "1";
  document.addEventListener("click", (event) => {
    if (!MOBILE_UA.test(navigator.userAgent)) return;
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>("a[data-mobile-url]")
        : null;
    const mobileUrl = target?.dataset.mobileUrl;
    if (!mobileUrl) return;
    event.preventDefault();
    window.location.href = mobileUrl;
  });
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
void initializePanelManager();

function reinitPageFeatures() {
  initGoldDustBackground();
  initArcaneMagic();
  initFancybox();
  initMediaMasonry();
}

// ClientRouter re-executes module scripts on every in-site navigation, so
// document/window listeners must be registered exactly once — otherwise they
// accumulate and fire N times per event after N navigations.
if (!window.__layoutRuntimeBound) {
  window.__layoutRuntimeBound = true;
  bindMobileUrlLinks();
  document.addEventListener("astro:after-swap", () => {
    triggerConstructivismAssembly();
    initFancybox();
    initMediaMasonry();
  });
  document.addEventListener("astro:page-load", reinitPageFeatures);
}

runOnDocumentReady(async () => {
  reinitPageFeatures();
  await initializePanelManager();
});
