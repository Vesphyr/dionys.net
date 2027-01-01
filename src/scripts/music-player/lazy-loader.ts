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
  songId?: string | number;
}

interface MusicStateDetail {
  songId: string;
  isPlaying: boolean;
}

declare global {
  interface Window {
    __musicLauncherBound?: boolean;
    __dionysMusicState?: MusicStateDetail;
  }
}

let mountPromise: Promise<void> | null = null;
let autoStartAttempted = false;
let pendingOpenOnMount = false;
let pendingFocusOnMount = false;
let pendingSongId: string | number | undefined;
const musicCssHrefs = new Set<string>();

function syncMusicCardStates(state?: MusicStateDetail): void {
  const current = state ?? window.__dionysMusicState;
  for (const btn of document.querySelectorAll<HTMLElement>(
    "[data-music-play-track]",
  )) {
    const id = btn.dataset.musicPlayTrack ?? "";
    const active = Boolean(
      current?.isPlaying && id && String(current.songId) === String(id),
    );
    btn.dataset.playing = active ? "true" : "false";
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    const label = btn.querySelector<HTMLElement>("[data-music-play-label]");
    if (label) {
      label.textContent = active ? "暂停" : "播放";
    }
    btn
      .closest("[data-music-card]")
      ?.setAttribute("data-playing", active ? "true" : "false");
  }
}

function isMusicPlayerStylesheet(href: string): boolean {
  return href.includes("MusicPlayer") && href.includes(".css");
}

function recordMusicPlayerStylesheets(): void {
  for (const link of document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="stylesheet"][href]',
  )) {
    const href = link.getAttribute("href") ?? "";
    if (isMusicPlayerStylesheet(href)) {
      musicCssHrefs.add(href);
    }
  }
}

function ensureMusicPlayerStylesheets(doc: Document): void {
  if (!doc.head || musicCssHrefs.size === 0) return;
  for (const href of musicCssHrefs) {
    const exists = Array.from(
      doc.head.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"][href]',
      ),
    ).some((link) => link.getAttribute("href") === href);
    if (exists) continue;
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    doc.head.appendChild(link);
  }
}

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

  if (options.songId !== undefined) {
    pendingSongId = options.songId;
  }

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
      recordMusicPlayerStylesheets();
      const focusStillInHost =
        shouldRestoreFocus ||
        pendingFocusOnMount ||
        Boolean(triggerBtn && document.activeElement === triggerBtn) ||
        currentHost.contains(document.activeElement);
      const openNow = options.open || pendingOpenOnMount;
      const songIdNow = options.songId ?? pendingSongId;

      currentHost.replaceChildren();
      currentHost.dataset.musicPlayerMounted = "true";
      const PlayerComponent = MusicPlayer as unknown as Component<{
        initialOpen?: boolean;
        initialAutoPlay?: InitialAutoPlayMode;
        initialSongId?: string | number;
      }>;
      mount(PlayerComponent, {
        target: currentHost,
        props: {
          initialOpen: openNow,
          initialAutoPlay: options.autoPlay,
          initialSongId: songIdNow,
        },
      });

      pendingOpenOnMount = false;
      pendingFocusOnMount = false;
      pendingSongId = undefined;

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

  // Astro View Transitions replaces <head> stylesheets not present in the
  // destination HTML, which would otherwise strip the dynamically loaded
  // MusicPlayer CSS while #music-player-host persists.
  document.addEventListener("astro:before-swap", (event) => {
    recordMusicPlayerStylesheets();
    const newDocument = (event as Event & { newDocument?: Document })
      .newDocument;
    if (newDocument) {
      ensureMusicPlayerStylesheets(newDocument);
    }
  });

  document.addEventListener("astro:after-swap", () => {
    if (
      document.getElementById("music-player-host")?.dataset
        .musicPlayerMounted === "true"
    ) {
      ensureMusicPlayerStylesheets(document);
    }
  });

  window.addEventListener("dionys:music-state", (event) => {
    syncMusicCardStates((event as CustomEvent<MusicStateDetail>).detail);
  });

  const applyTrackDeepLink = (): void => {
    const rawTrack = new URLSearchParams(window.location.search)
      .get("track")
      ?.trim();
    if (!rawTrack || !/^\d+$/.test(rawTrack)) return;
    autoStartAttempted = true;
    const host = document.getElementById("music-player-host");
    if (host && host.dataset.musicPlayerMounted === "true") {
      window.dispatchEvent(
        new CustomEvent("dionys:music-play-track", {
          detail: { id: rawTrack },
        }),
      );
      return;
    }
    const launcherBtn = document.querySelector<HTMLElement>(
      "[data-music-launcher-btn]",
    );
    void hydrateMusicPlayer(launcherBtn, {
      open: true,
      autoPlay: "passive",
      songId: rawTrack,
    });
  };

  document.addEventListener("astro:page-load", () => {
    syncMusicCardStates();
    applyTrackDeepLink();
  });

  applyTrackDeepLink();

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

      const trackBtn = target.closest<HTMLElement>("[data-music-play-track]");
      if (trackBtn) {
        if (event.defaultPrevented) return;
        event.preventDefault();
        const rawId = trackBtn.dataset.musicPlayTrack;
        if (!rawId) return;
        autoStartAttempted = true;
        const host = document.getElementById("music-player-host");
        if (host && host.dataset.musicPlayerMounted === "true") {
          window.dispatchEvent(
            new CustomEvent("dionys:music-play-track", {
              detail: { id: rawId },
            }),
          );
        } else {
          void hydrateMusicPlayer(trackBtn, {
            open: false,
            autoPlay: "user",
            songId: rawId,
          });
        }
        return;
      }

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
