import type { Song } from "./player-types";

export const PLAYER_STATE_STORAGE_KEY = "dionys:music-state";

export interface PersistedPlayerState {
  songId?: number | string;
  currentTime?: number;
  isShuffled?: boolean;
  isRepeating?: number;
  userPaused?: boolean;
}

export function loadPersistedPlayerState(): PersistedPlayerState {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PLAYER_STATE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PersistedPlayerState;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function savePersistedPlayerState(patch: PersistedPlayerState): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadPersistedPlayerState();
    window.localStorage.setItem(
      PLAYER_STATE_STORAGE_KEY,
      JSON.stringify({ ...current, ...patch }),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

let activeFadeRaf: number | null = null;
let activeFadeTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelAudioFade(): void {
  if (activeFadeRaf !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(activeFadeRaf);
    activeFadeRaf = null;
  }
  if (activeFadeTimer !== null) {
    clearTimeout(activeFadeTimer);
    activeFadeTimer = null;
  }
}

export function fadeAudioVolume(
  audio: HTMLAudioElement | null | undefined,
  from: number,
  to: number,
  durationMs = 240,
  onComplete?: () => void,
): void {
  cancelAudioFade();
  if (!audio) {
    onComplete?.();
    return;
  }

  const startVol = Math.min(1, Math.max(0, from));
  const endVol = Math.min(1, Math.max(0, to));
  const isHidden = typeof document !== "undefined" && document.hidden;

  if (
    durationMs <= 0 ||
    isHidden ||
    typeof requestAnimationFrame !== "function"
  ) {
    audio.volume = endVol;
    onComplete?.();
    return;
  }

  const startTime = performance.now();
  audio.volume = startVol;

  const finish = () => {
    cancelAudioFade();
    audio.volume = endVol;
    onComplete?.();
  };

  activeFadeTimer = setTimeout(finish, durationMs + 60);

  const step = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - startTime) / durationMs));
    audio.volume = startVol + (endVol - startVol) * progress;
    if (progress < 1) {
      activeFadeRaf = requestAnimationFrame(step);
    } else {
      finish();
    }
  };

  activeFadeRaf = requestAnimationFrame(step);
}

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeekTo?: (time: number) => void;
}

export function bindMediaSessionHandlers(
  handlers: MediaSessionHandlers,
): () => void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
    return () => {};
  }

  const ms = navigator.mediaSession;
  const actions: Array<[MediaSessionAction, MediaSessionActionHandler | null]> =
    [
      ["play", handlers.onPlay],
      ["pause", handlers.onPause],
      ["previoustrack", handlers.onPrevious],
      ["nexttrack", handlers.onNext],
      [
        "seekto",
        handlers.onSeekTo
          ? (details) => {
              if (typeof details.seekTime === "number") {
                handlers.onSeekTo?.(details.seekTime);
              }
            }
          : null,
      ],
    ];

  for (const [action, handler] of actions) {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      // Action unsupported by this browser
    }
  }

  return () => {
    for (const [action] of actions) {
      try {
        ms.setActionHandler(action, null);
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

function inferImageMimeType(src: string): string | undefined {
  const clean = src.split("?")[0]?.split("#")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  return undefined;
}

export function updateMediaSessionMetadata(
  song: Song,
  resolveAsset: (path: string) => string,
): void {
  if (
    typeof navigator === "undefined" ||
    !("mediaSession" in navigator) ||
    typeof MediaMetadata === "undefined"
  ) {
    return;
  }

  try {
    const artwork = song.cover
      ? [
          (() => {
            const resolvedSrc = resolveAsset(song.cover);
            const mimeType = inferImageMimeType(resolvedSrc);
            return mimeType
              ? { src: resolvedSrc, sizes: "512x512", type: mimeType }
              : { src: resolvedSrc, sizes: "512x512" };
          })(),
        ]
      : [];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title || "Dionys",
      artist: song.artist || "",
      album: "Dionys",
      artwork,
    });
  } catch {
    // Ignore metadata update errors
  }
}

export function updateMediaSessionPlaybackState(isPlaying: boolean): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
    return;
  }
  try {
    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
  } catch {
    // Ignore unsupported playbackState
  }
}
