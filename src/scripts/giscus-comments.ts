import { registerPageScript } from "./page-lifecycle.ts";

const VALID_HUES = new Set([32, 272, 335]);
const DEFAULT_HUE = 32;

function getCurrentHue(): number {
  const inlineHue = Number.parseInt(
    document.documentElement.style.getPropertyValue("--hue"),
    10,
  );
  if (VALID_HUES.has(inlineHue)) return inlineHue;

  try {
    const storedHue = Number.parseInt(localStorage.getItem("hue-v3") || "", 10);
    if (VALID_HUES.has(storedHue)) return storedHue;
  } catch {
    // Ignore storage errors in private browsing.
  }

  const carrierHue = Number.parseInt(
    document.getElementById("config-carrier")?.dataset.hue || "",
    10,
  );
  return VALID_HUES.has(carrierHue) ? carrierHue : DEFAULT_HUE;
}

function getThemeUrl(): string {
  if (document.documentElement.getAttribute("data-art-style") === "song") {
    return "light";
  }
  return `https://dionys.net/css/giscus-${getCurrentHue()}.css`;
}

function syncGiscusTheme(): void {
  const iframe = document.querySelector<HTMLIFrameElement>(
    "iframe.giscus-frame",
  );
  if (!iframe?.contentWindow) return;

  iframe.contentWindow.postMessage(
    { giscus: { setConfig: { theme: getThemeUrl() } } },
    "https://giscus.app",
  );
}

function mountGiscus(container: HTMLElement): void {
  if (container.dataset.giscusMounted === "true") return;
  container.dataset.giscusMounted = "true";

  const { repo, repoId, category, categoryId } = container.dataset;
  if (!repo || !repoId || !category || !categoryId) return;

  const script = document.createElement("script");
  script.src = "https://giscus.app/client.js";
  script.async = true;
  script.crossOrigin = "anonymous";
  script.setAttribute("data-repo", repo);
  script.setAttribute("data-repo-id", repoId);
  script.setAttribute("data-category", category);
  script.setAttribute("data-category-id", categoryId);
  script.setAttribute("data-mapping", "pathname");
  script.setAttribute("data-strict", "0");
  script.setAttribute("data-reactions-enabled", "1");
  script.setAttribute("data-emit-metadata", "0");
  script.setAttribute("data-input-position", "top");
  script.setAttribute("data-theme", getThemeUrl());
  script.setAttribute("data-lang", "zh-CN");

  container.replaceChildren(script);
}

registerPageScript("giscus-comments", {
  shouldRun() {
    return document.querySelector(".giscus-mount") !== null;
  },
  init() {
    const container = document.querySelector<HTMLElement>(".giscus-mount");
    if (!container) return;

    let observer: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            observer = null;
            mountGiscus(container);
          }
        },
        { rootMargin: "300px" },
      );
      observer.observe(container);
    } else {
      mountGiscus(container);
    }

    const themeObserver = new MutationObserver(() => {
      syncGiscusTheme();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "data-art-style"],
    });

    return () => {
      observer?.disconnect();
      themeObserver.disconnect();
    };
  },
});
