import type { Component } from "svelte";

declare global {
  interface Window {
    __musicLauncherBound?: boolean;
  }
}

type InitialAutoPlayMode = "user" | "passive" | false;

interface HydrateOptions {
  open: boolean;
  autoPlay: InitialAutoPlayMode;
}

let mountPromise: Promise<void> | null = null;
let autoStartAttempted = false;
let pendingOpenOnMount = false;
let pendingFocusOnMount = false;

function focusExpandedPlayer(host: HTMLElement): void {
  requestAnimationFrame(() => {
    host
      .querySelector<HTMLElement>(
        ".expanded-player .play-hero-btn:not([disabled]), .expanded-player .player-icon-btn:not([disabled])",
      )
      ?.focus({ preventScroll: true });
  });
}

async function hydrateMusicPlayer(
  triggerBtn: HTMLElement | null,
  options: HydrateOptions,
): Promise<void> {
  const host = document.getElementById("music-player-host");
  if (!host || host.dataset.musicPlayerMounted === "true") return;

  if (options.open) {
    pendingOpenOnMount = true;
    if (
      triggerBtn &&
      (document.activeElement === triggerBtn ||
        host.contains(document.activeElement))
    ) {
      pendingFocusOnMount = true;
    }
  }

  if (mountPromise) return mountPromise;

  if (triggerBtn) {
    triggerBtn.classList.add("is-loading");
    if (options.open) {
      triggerBtn.setAttribute("aria-busy", "true");
    }
  }

  const shouldRestoreFocus = pendingFocusOnMount;

  mountPromise = Promise.all([
    import("svelte"),
    import("../../components/widget/MusicPlayer.svelte"),
  ])
    .then(([{ mount }, { default: MusicPlayer }]) => {
      const currentHost = document.getElementById("music-player-host");
      if (!currentHost || currentHost.dataset.musicPlayerMounted === "true") {
        return;
      }
      const focusStillInHost =
        shouldRestoreFocus ||
        pendingFocusOnMount ||
        Boolean(triggerBtn && document.activeElement === triggerBtn) ||
        currentHost.contains(document.activeElement);
      const openNow = options.open || pendingOpenOnMount;

      currentHost.replaceChildren();
      currentHost.dataset.musicPlayerMounted = "true";
      const PlayerComponent = MusicPlayer as unknown as Component<{
        initialOpen?: boolean;
        initialAutoPlay?: InitialAutoPlayMode;
      }>;
      mount(PlayerComponent, {
        target: currentHost,
        props: {
          initialOpen: openNow,
          initialAutoPlay: options.autoPlay,
        },
      });

      pendingOpenOnMount = false;
      pendingFocusOnMount = false;

      if (openNow && focusStillInHost) {
        focusExpandedPlayer(currentHost);
      }
    })
    .catch(() => {
      mountPromise = null;
      pendingOpenOnMount = false;
      pendingFocusOnMount = false;
      if (triggerBtn) {
        triggerBtn.removeAttribute("aria-busy");
        triggerBtn.classList.remove("is-loading");
        triggerBtn.setAttribute("title", "播放器加载失败，请点击重试");
      }
      if (options.open) {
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
      }
    });

  return mountPromise;
}

export function initMusicPlayerLauncher(): void {
  if (typeof window === "undefined" || window.__musicLauncherBound) return;
  window.__musicLauncherBound = true;

  document.addEventListener(
    "click",
    (event) => {
      if (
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
      if (launcherBtn) {
        if (event.defaultPrevented) return;
        event.preventDefault();
        autoStartAttempted = true;
        void hydrateMusicPlayer(launcherBtn, {
          open: true,
          autoPlay: "user",
        });
        return;
      }

      // First genuine user click anywhere on the site starts music playback
      // silently in the background (without opening the drawer or stealing focus).
      if (autoStartAttempted || !event.isTrusted) return;
      const host = document.getElementById("music-player-host");
      if (!host || host.dataset.musicPlayerMounted === "true") {
        autoStartAttempted = true;
        return;
      }
      autoStartAttempted = true;
      const fallbackBtn = document.querySelector<HTMLElement>(
        "[data-music-launcher-btn]",
      );
      void hydrateMusicPlayer(fallbackBtn, {
        open: false,
        autoPlay: "passive",
      });
    },
    { capture: true },
  );
}
