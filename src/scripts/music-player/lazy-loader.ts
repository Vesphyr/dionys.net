import type { Component } from "svelte";

declare global {
  interface Window {
    __musicLauncherBound?: boolean;
  }
}

let mountPromise: Promise<void> | null = null;

async function hydrateMusicPlayer(triggerBtn: HTMLElement): Promise<void> {
  const host = document.getElementById("music-player-host");
  if (!host || host.dataset.musicPlayerMounted === "true") return;
  if (mountPromise) return mountPromise;

  triggerBtn.setAttribute("aria-busy", "true");
  triggerBtn.classList.add("is-loading");
  const hadFocusOnLauncher =
    document.activeElement === triggerBtn ||
    host.contains(document.activeElement);

  mountPromise = Promise.all([
    import("svelte"),
    import("../../components/widget/MusicPlayer.svelte"),
  ])
    .then(([{ mount }, { default: MusicPlayer }]) => {
      const currentHost = document.getElementById("music-player-host");
      if (!currentHost || currentHost.dataset.musicPlayerMounted === "true") {
        return;
      }
      const shouldRestoreFocus =
        hadFocusOnLauncher ||
        document.activeElement === triggerBtn ||
        currentHost.contains(document.activeElement);
      currentHost.replaceChildren();
      currentHost.dataset.musicPlayerMounted = "true";
      const PlayerComponent = MusicPlayer as unknown as Component<{
        initialOpen?: boolean;
      }>;
      mount(PlayerComponent, {
        target: currentHost,
        props: { initialOpen: true },
      });
      if (shouldRestoreFocus) {
        requestAnimationFrame(() => {
          currentHost
            .querySelector<HTMLElement>(
              ".expanded-player .play-hero-btn:not([disabled]), .expanded-player .player-icon-btn:not([disabled])",
            )
            ?.focus({ preventScroll: true });
        });
      }
    })
    .catch(() => {
      mountPromise = null;
      triggerBtn.removeAttribute("aria-busy");
      triggerBtn.classList.remove("is-loading");
      triggerBtn.setAttribute("title", "播放器加载失败，请点击重试");
      const currentHost = document.getElementById("music-player-host");
      if (currentHost) {
        let notice = currentHost.querySelector<HTMLElement>(
          "[data-music-load-error]",
        );
        if (!notice) {
          notice = document.createElement("span");
          notice.dataset.musicLoadError = "true";
          notice.setAttribute("role", "status");
          notice.setAttribute("aria-live", "polite");
          notice.className = "music-load-error sr-only";
          currentHost.appendChild(notice);
        }
        notice.textContent = "音乐播放器加载失败，请稍后重试。";
      }
    });

  return mountPromise;
}

export function initMusicPlayerLauncher(): void {
  if (typeof window === "undefined" || window.__musicLauncherBound) return;
  window.__musicLauncherBound = true;

  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) return;
    const launcherBtn = target.closest<HTMLElement>(
      "[data-music-launcher-btn]",
    );
    if (!launcherBtn) return;

    event.preventDefault();
    void hydrateMusicPlayer(launcherBtn);
  });
}
