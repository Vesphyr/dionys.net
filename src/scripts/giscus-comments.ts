import { getConstructMode } from "../utils/setting-utils";
import { registerPageScript } from "./page-lifecycle.ts";

function getThemeUrl(): string {
  const mode = getConstructMode();
  return mode === "day"
    ? "https://dionys.net/css/giscus-constructivism-day.css"
    : "https://dionys.net/css/giscus-constructivism.css";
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
  script.onerror = () => {
    const fallback = document.createElement("p");
    fallback.className = "text-sm text-60 m-0 leading-relaxed";
    fallback.append("评论区暂时无法加载，请检查网络或前往 ");
    const link = document.createElement("a");
    link.href = `https://github.com/${repo}/discussions`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "underline text-(--primary-text) hover:text-(--primary)";
    link.textContent = "GitHub Discussions";
    fallback.append(link, " 参与讨论。");
    container.replaceChildren(fallback);
  };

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

    let initialThemeSynced = false;
    const handleGiscusMessage = (event: MessageEvent) => {
      if (initialThemeSynced || event.origin !== "https://giscus.app") return;
      if (
        typeof event.data === "object" &&
        event.data !== null &&
        "giscus" in event.data
      ) {
        const iframe = document.querySelector<HTMLIFrameElement>(
          "iframe.giscus-frame",
        );
        if (!iframe?.contentWindow || event.source !== iframe.contentWindow) {
          return;
        }
        initialThemeSynced = true;
        syncGiscusTheme();
      }
    };
    window.addEventListener("message", handleGiscusMessage);

    const themeObserver = new MutationObserver(() => {
      syncGiscusTheme();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      observer?.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("message", handleGiscusMessage);
    };
  },
});
