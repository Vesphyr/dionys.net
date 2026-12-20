import { registerPageScript } from "./page-lifecycle.ts";

const VALID_GISCUS_STYLES = new Set([
  "space",
  "neoclassicism",
  "constructivism",
  "romanticism",
]);

function getThemeUrl(): string {
  const rawStyle =
    document.documentElement.getAttribute("data-art-style") || "space";
  const style = VALID_GISCUS_STYLES.has(rawStyle) ? rawStyle : "space";
  return `https://dionys.net/css/giscus-${style}.css`;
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
      attributeFilter: ["data-art-style"],
    });

    return () => {
      observer?.disconnect();
      themeObserver.disconnect();
    };
  },
});
