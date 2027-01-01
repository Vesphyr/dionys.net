<script lang="ts">
  import Icon from "../misc/Icon.svelte";
  import "../../styles/music-player.css";
  import { onMount, tick } from "svelte";
  import { musicPlayerConfig } from "../../config";
  import {
    bindMediaSessionHandlers,
    cancelAudioFade,
    fadeAudioVolume,
    loadPersistedPlayerState,
    savePersistedPlayerState,
    updateMediaSessionMetadata,
    updateMediaSessionPlaybackState,
  } from "../../scripts/music-player/audio-controller";
  import { fetchLocalPlaylistSongs } from "../../scripts/music-player/player-meting";
  import {
    bindPlayerDocumentEvents,
  } from "../../scripts/music-player/player-runtime";
  import {
    createSong,
    getAssetPath,
    type Song,
  } from "../../scripts/music-player/player-types";
  import MusicMiniToggle from "./MusicMiniToggle.svelte";
  import MusicPlaylistDrawer from "./MusicPlaylistDrawer.svelte";

  export let initialOpen = false;
  export let initialAutoPlay: "user" | "passive" | false = false;
  export let initialSongId: string | number | undefined = undefined;

  let playlistEndpoint = musicPlayerConfig.playlistEndpoint;
  const DEFAULT_AUDIO_VOLUME = 1;
  const AUDIO_LOAD_TIMEOUT_MS = 12000;
  const SKIP_FAILURE_THRESHOLD = 3;

  let isPlaying = false;
  let isHidden = !initialOpen;
  let showPlaylist = false;
  let currentTime = 0;
  let duration = 0;
  let isLoading = false;
  let isShuffled = true;
  let isRepeating = 2;
  let errorMessage = "";
  let showError = false;
  let willAutoPlay = false;
  let playlistLoaded = false;
  let playlistLoadPromise: Promise<boolean> | null = null;
  let isDraggingProgress = false;
  let pendingSeekTime: number | null = null;
  let userPaused = true;
  let lastSavedTime = 0;

  let currentSong: Song = createSong({
    title: "加载中...",
    artist: "未知艺术家",
  });
  let playlist: Song[] = [];
  let currentIndex = 0;
  let brokenSongs: Set<number> = new Set();

  let audio: HTMLAudioElement;
  let progressBar: HTMLElement;
  let playerRoot: HTMLDivElement;
  let playlistPanel: HTMLElement | undefined;
  let playlistToggleButton: HTMLButtonElement | undefined;
  let songTitleViewport: HTMLDivElement;
  let songTitleText: HTMLSpanElement;
  let shouldScrollSongTitle = false;
  let songTitleMeasureToken = 0;
  let audioLoadTimeout: ReturnType<typeof setTimeout> | undefined;
  let loadSongTimeout: ReturnType<typeof setTimeout> | undefined;
  let skipTimeout: ReturnType<typeof setTimeout> | undefined;
  let failedPlaybackAttempts = 0;
  let playHistory: number[] = [];
  let activeDragCleanup: (() => void) | null = null;
  let passiveAutoPlayActive = false;
  let pendingPassiveRetryCleanup: (() => void) | null = null;

  function syncInert(node: HTMLElement, value: boolean) {
    node.inert = value;
    return {
      update(next: boolean) {
        node.inert = next;
      },
    };
  }

  function queueSongTitleMeasure() {
    if (isHidden) {
      shouldScrollSongTitle = false;
      return;
    }
    const measureToken = ++songTitleMeasureToken;
    tick().then(() => {
      if (
        measureToken !== songTitleMeasureToken ||
        isHidden ||
        !songTitleViewport ||
        !songTitleText
      ) {
        return;
      }

      const overflowDistance =
        songTitleText.scrollWidth - songTitleViewport.clientWidth;
      const nextScrolling = overflowDistance > 2;
      const scrollingChanged = nextScrolling !== shouldScrollSongTitle;
      shouldScrollSongTitle = nextScrolling;
      songTitleViewport.style.setProperty(
        "--song-title-scroll-distance",
        `${Math.max(overflowDistance, 0)}px`,
      );
      songTitleViewport.style.setProperty(
        "--song-title-scroll-duration",
        `${Math.min(Math.max(songTitleText.scrollWidth / 28, 8), 20)}s`,
      );
      if (scrollingChanged) {
        tick().then(() => {
          if (
            measureToken !== songTitleMeasureToken ||
            isHidden ||
            !songTitleViewport ||
            !songTitleText
          ) {
            return;
          }
          const updatedOverflow =
            songTitleText.scrollWidth - songTitleViewport.clientWidth;
          songTitleViewport.style.setProperty(
            "--song-title-scroll-distance",
            `${Math.max(updatedOverflow, 0)}px`,
          );
          songTitleViewport.style.setProperty(
            "--song-title-scroll-duration",
            `${Math.min(Math.max(songTitleText.scrollWidth / 28, 8), 20)}s`,
          );
        });
      }
    });
  }

  $: {
    void currentSong.title;
    void isHidden;
    queueSongTitleMeasure();
  }

  $: trackNumber =
    playlist.length > 0 ? String(currentIndex + 1).padStart(2, "0") : "";
  $: progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  $: modeLabel = isShuffled ? "随机" : isRepeating === 1 ? "单曲" : "循环";
  $: currentCoverSrc = currentSong.cover ? getAssetPath(currentSong.cover) : "";
  $: if (typeof document !== "undefined") {
    if (isPlaying && !isLoading) {
      document.documentElement.setAttribute("data-music-playing", "true");
    } else {
      document.documentElement.removeAttribute("data-music-playing");
    }
  }

  function setPlayerFallback(
    title: string,
    artist = "该歌曲暂未提供离线版本，请稍后重试",
  ) {
    clearAudioLoadTimeout();
    currentSong = createSong({ title, artist });
    currentTime = 0;
    duration = 0;
    isLoading = false;
    isPlaying = false;
    willAutoPlay = false;
  }

  function clearAudioLoadTimeout() {
    if (!audioLoadTimeout) return;
    clearTimeout(audioLoadTimeout);
    audioLoadTimeout = undefined;
  }

  function clearLoadSongTimeout() {
    if (!loadSongTimeout) return;
    clearTimeout(loadSongTimeout);
    loadSongTimeout = undefined;
  }

  function clearPassiveRetry() {
    if (pendingPassiveRetryCleanup) {
      pendingPassiveRetryCleanup();
      pendingPassiveRetryCleanup = null;
    }
    passiveAutoPlayActive = false;
  }

  function armPassiveRetry() {
    if (pendingPassiveRetryCleanup || typeof document === "undefined") return;
    const onNextGesture = (event: MouseEvent) => {
      if (
        !event.isTrusted ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target;
      if (target instanceof Element && playerRoot?.contains(target)) {
        // Player controls handle their own playback logic cleanly.
        clearPassiveRetry();
        return;
      }
      clearPassiveRetry();
      if (!isPlaying && currentSong.url && !userPaused) {
        playCurrentAudio();
      }
    };
    document.addEventListener("click", onNextGesture, { capture: true });
    pendingPassiveRetryCleanup = () => {
      document.removeEventListener("click", onNextGesture, { capture: true });
    };
  }

  function startAudioLoadTimeout() {
    clearAudioLoadTimeout();
    const loadingSongUrl = currentSong.url;
    audioLoadTimeout = setTimeout(() => {
      if (!isLoading || currentSong.url !== loadingSongUrl) return;
      handlePlaybackFailure(
        `${"当前歌曲加载失败，正在尝试下一首"} - ${currentSong.title}`,
        true,
      );
    }, AUDIO_LOAD_TIMEOUT_MS);
  }

  function markAudioReady() {
    clearAudioLoadTimeout();
    isLoading = false;
    failedPlaybackAttempts = 0;
  }

  function handlePlaybackFailure(message: string, shouldSkip: boolean) {
    clearAudioLoadTimeout();
    clearTimeout(skipTimeout);
    skipTimeout = undefined;
    isLoading = false;
    isPlaying = false;
    failedPlaybackAttempts += 1;
    brokenSongs = new Set([...brokenSongs, currentSong.id]);

    const canSkip =
      shouldSkip &&
      playlist.length > 1 &&
      failedPlaybackAttempts <= SKIP_FAILURE_THRESHOLD &&
      failedPlaybackAttempts < playlist.length;

    if (canSkip) {
      showErrorMessage(
        `${"无法播放，已跳过"} - ${currentSong.title}`,
      );
      skipTimeout = setTimeout(() => {
        skipTimeout = undefined;
        nextSong(true);
      }, 800);
      return;
    }

    if (failedPlaybackAttempts > SKIP_FAILURE_THRESHOLD) {
      showErrorMessage("多首歌曲无法播放，请稍后重试");
    } else {
      showErrorMessage(message);
    }

    willAutoPlay = false;
  }

  async function fetchMetingPlaylist(autoPlay: boolean): Promise<boolean> {
    if (!playlistEndpoint) {
      setPlayerFallback("音乐暂不可用");
      return false;
    }

    isLoading = true;
    try {
      playlist = await fetchLocalPlaylistSongs({
        endpoint: playlistEndpoint,
        unknownSongLabel: "未知歌曲",
        unknownArtistLabel: "未知艺术家",
      });

      if (playlist.length > 0) {
        const persisted = loadPersistedPlayerState();
        const savedIndex =
          persisted.songId !== undefined
            ? playlist.findIndex(
                (song) => String(song.id) === String(persisted.songId),
              )
            : -1;
        const targetIndex =
          initialSongId !== undefined
            ? playlist.findIndex(
                (song) => String(song.id) === String(initialSongId),
              )
            : -1;
        const usePersisted = targetIndex < 0 && savedIndex >= 0;
        currentIndex =
          targetIndex >= 0 ? targetIndex : savedIndex >= 0 ? savedIndex : 0;
        pendingSeekTime =
          usePersisted &&
          typeof persisted.currentTime === "number" &&
          persisted.currentTime > 0
            ? persisted.currentTime
            : null;
        initialSongId = undefined;
        willAutoPlay = autoPlay;
        loadSong(playlist[currentIndex], true, autoPlay);
        return true;
      } else {
        setPlayerFallback("播放列表中没有可用歌曲");
        if (!passiveAutoPlayActive) {
          showErrorMessage("播放列表中没有可用歌曲");
        }
      }
    } catch (_error) {
      setPlayerFallback("音乐暂不可用");
      if (!passiveAutoPlayActive) {
        showErrorMessage("获取播放列表失败");
      }
      isLoading = false;
    } finally {
      if (playlist.length === 0) isLoading = false;
    }

    return false;
  }

  function lazyLoadPlaylist(autoPlay = false): Promise<boolean> {
    if (playlistLoaded && playlist.length > 0) {
      return Promise.resolve(true);
    }
    if (playlistLoadPromise) {
      return playlistLoadPromise;
    }
    playlistLoaded = true;
    playlistLoadPromise = fetchMetingPlaylist(autoPlay).then((ok) => {
      if (!ok) playlistLoaded = false;
      playlistLoadPromise = null;
      return ok;
    });
    return playlistLoadPromise;
  }

  function playCurrentAudio() {
    if (!audio || !currentSong.url) {
      setPlayerFallback("音乐暂不可用");
      if (!passiveAutoPlayActive) {
        showErrorMessage("该歌曲暂未提供离线版本，请稍后重试");
      }
      return;
    }

    clearLoadSongTimeout();
    isLoading = true;
    startAudioLoadTimeout();
    const expectedSongId = currentSong.id;

    const attemptPlayback = () => {
      if (!audio || currentSong.id !== expectedSongId) return;

      audio.muted = false;
      const playPromise = audio.play();
      if (playPromise === undefined) return;

      playPromise.catch((error) => {
        if (currentSong.id !== expectedSongId) return;
        isLoading = false;
        isPlaying = false;
        clearAudioLoadTimeout();
        if (error.name === "NotAllowedError") {
          if (passiveAutoPlayActive) {
            armPassiveRetry();
          } else {
            showErrorMessage("浏览器阻止了自动播放，请点击播放按钮开始");
          }
        } else if (error.name === "AbortError") {
          return;
        } else {
          handlePlaybackFailure("该歌曲暂未提供离线版本，请稍后重试", false);
        }
      });
    };

    // Ensure the browser actually fetches audio bytes when playback is requested
    // (the element defaults to preload="none" so paused page reloads download 0 bytes).
    if (audio.preload === "none") {
      audio.preload = "auto";
    }

    attemptPlayback();
  }

  async function togglePlay() {
    clearPassiveRetry();
    if (!playlistLoaded || playlist.length === 0) {
      const wasInFlight = playlistLoadPromise !== null;
      userPaused = false;
      const loaded = await lazyLoadPlaylist(true);
      if (!loaded) return;
      if (wasInFlight) {
        await tick();
        if (audio && currentSong.url && !isPlaying) {
          playCurrentAudio();
        }
      }
      return;
    }
    if (!audio || !currentSong.url) return;

    if (isPlaying || (isLoading && willAutoPlay)) {
      const shouldFade = isPlaying && !audio.muted;
      userPaused = true;
      willAutoPlay = false;
      clearLoadSongTimeout();
      clearAudioLoadTimeout();
      isLoading = false;
      savePersistedPlayerState({
        songId: currentSong.id,
        currentTime: Math.floor(currentTime),
        userPaused: true,
      });
      if (shouldFade) {
        fadeAudioVolume(audio, audio.volume, 0, 220, () => {
          audio?.pause();
          if (audio) audio.volume = DEFAULT_AUDIO_VOLUME;
        });
      } else {
        audio.pause();
      }
      return;
    }

    userPaused = false;
    playCurrentAudio();
  }

  function togglePlaylist() {
    if (!playlistLoaded) {
      void lazyLoadPlaylist(false);
    }

    const willOpen = !showPlaylist;
    showPlaylist = willOpen;
    if (willOpen) {
      window.dispatchEvent(
        new CustomEvent("dionys:overlay-open", {
          detail: { source: "music-playlist" },
        }),
      );
    }
  }

  function toggleHidden() {
    const hadFocusInside =
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement &&
      Boolean(playerRoot?.contains(document.activeElement));
    isHidden = !isHidden;
    if (isHidden) {
      showPlaylist = false;
      if (hadFocusInside) {
        tick().then(() => {
          playerRoot
            ?.querySelector<HTMLElement>(".orb-player")
            ?.focus({ preventScroll: true });
        });
      }
    } else {
      if (hadFocusInside) {
        tick().then(() => {
          playerRoot
            ?.querySelector<HTMLElement>(
              ".expanded-player .play-hero-btn:not([disabled]), .expanded-player .player-icon-btn:not([disabled])",
            )
            ?.focus({ preventScroll: true });
        });
      }
      if (!playlistLoaded) {
        void lazyLoadPlaylist(false);
      }
    }
  }

  function closePlaylist() {
    showPlaylist = false;
  }

  function toggleRepeat() {
    if (isShuffled) {
      // 随机播放 → 循环播放
      isShuffled = false;
      isRepeating = 2;
    } else if (isRepeating === 2) {
      // 循环播放 → 单曲循环
      isRepeating = 1;
    } else {
      // 单曲循环 → 随机播放
      isShuffled = true;
      isRepeating = 2;
    }
    savePersistedPlayerState({ isShuffled, isRepeating });
  }

  function pickNextPlayableIndex(direction: 1 | -1): number | null {
    if (playlist.length <= 1) return null;
    if (isShuffled) {
      const candidates: number[] = [];
      for (let i = 0; i < playlist.length; i++) {
        if (i !== currentIndex && !brokenSongs.has(playlist[i]?.id)) {
          candidates.push(i);
        }
      }
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    let newIndex = currentIndex;
    for (let i = 0; i < playlist.length; i++) {
      newIndex =
        direction === 1
          ? newIndex < playlist.length - 1
            ? newIndex + 1
            : 0
          : newIndex > 0
            ? newIndex - 1
            : playlist.length - 1;
      if (!brokenSongs.has(playlist[newIndex]?.id)) {
        return newIndex;
      }
    }
    return null;
  }

  function previousSong() {
    if (playlist.length <= 1) return;

    if (isShuffled) {
      while (playHistory.length > 0) {
        const prevIdx = playHistory.pop();
        if (
          typeof prevIdx === "number" &&
          prevIdx >= 0 &&
          prevIdx < playlist.length &&
          prevIdx !== currentIndex &&
          !brokenSongs.has(playlist[prevIdx]?.id)
        ) {
          playSong(prevIdx, true, false);
          return;
        }
      }
    }

    const newIndex = pickNextPlayableIndex(-1);
    if (newIndex !== null) {
      playSong(newIndex, true, false);
    }
  }

  function nextSong(autoPlay = true) {
    const newIndex = pickNextPlayableIndex(1);
    if (newIndex !== null) {
      playSong(newIndex, autoPlay);
    }
  }

  function playSong(index: number, autoPlay = true, recordHistory = true) {
    if (index < 0 || index >= playlist.length) return;
    clearPassiveRetry();

    if (recordHistory && index !== currentIndex) {
      playHistory.push(currentIndex);
      if (playHistory.length > 50) {
        playHistory.splice(0, playHistory.length - 50);
      }
    }

    willAutoPlay = autoPlay;
    currentIndex = index;
    failedPlaybackAttempts = 0;
    pendingSeekTime = null;
    loadSong(playlist[currentIndex], false);
  }

  function loadSong(
    song: Song,
    preservePendingSeek = false,
    immediate = false,
  ) {
    if (!song) return;

    if (!preservePendingSeek) {
      pendingSeekTime = null;
    }

    clearTimeout(skipTimeout);
    skipTimeout = undefined;
    cancelAudioFade();

    if (audio) {
      audio.volume = DEFAULT_AUDIO_VOLUME;
      audio.pause();
      audio.currentTime = 0;
    }

    currentSong = { ...song };
    currentTime = 0;
    lastSavedTime = 0;
    duration = song.duration ?? 0;
    clearAudioLoadTimeout();
    clearLoadSongTimeout();
    updateMediaSessionMetadata(song, getAssetPath);
    savePersistedPlayerState({
      songId: song.id,
      currentTime: pendingSeekTime ? Math.floor(pendingSeekTime) : 0,
    });

    if (song.url) {
      const shouldStartPlayback = willAutoPlay || isPlaying;
      isLoading = shouldStartPlayback;
      const loadingSongUrl = song.url;
      const startLoadingSong = () => {
        if (!audio || currentSong.url !== loadingSongUrl) return;
        const nextSrc = getAssetPath(loadingSongUrl);
        audio.preload = shouldStartPlayback ? "auto" : "none";
        if (audio.getAttribute("src") !== nextSrc) {
          audio.src = nextSrc;
        } else {
          audio.load();
        }
        if (shouldStartPlayback) {
          playCurrentAudio();
        }
      };
      if (immediate) {
        startLoadingSong();
      } else {
        loadSongTimeout = setTimeout(startLoadingSong, 50);
      }
      return;
    }

    if (audio) {
      audio.removeAttribute("src");
      audio.load();
    }
    isLoading = false;
  }

  function handleLoadSuccess() {
    markAudioReady();
    if (audio?.duration && audio.duration > 1) {
      duration = Math.floor(audio.duration);
      if (playlist[currentIndex]) {
        playlist[currentIndex].duration = duration;
      }
      currentSong.duration = duration;
    }
    if (pendingSeekTime !== null && audio && audio.readyState >= 1) {
      const effectiveDuration =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : duration;
      const clamped = Math.min(Math.max(pendingSeekTime, 0), effectiveDuration);
      audio.currentTime = clamped;
      currentTime = clamped;
      pendingSeekTime = null;
    }
  }

  function handleLoadError() {
    if (!currentSong.url) return;

    const shouldContinue = isPlaying || willAutoPlay;
    handlePlaybackFailure(
      `${"当前歌曲加载失败，正在尝试下一首"} - ${currentSong.title}`,
      shouldContinue,
    );
  }

  function handleAudioWaiting() {
    if (!isPlaying || !currentSong.url) return;
    if (audio && audio.readyState >= 3) return;
    isLoading = true;
    startAudioLoadTimeout();
  }

  function emitMusicState() {
    if (typeof window === "undefined") return;
    const detail = {
      songId: currentSong.id ? String(currentSong.id) : "",
      isPlaying,
    };
    (window as Window & { __dionysMusicState?: typeof detail }).__dionysMusicState =
      detail;
    window.dispatchEvent(new CustomEvent("dionys:music-state", { detail }));
  }

  function handleAudioPlay() {
    clearPassiveRetry();
    isPlaying = true;
    userPaused = false;
    updateMediaSessionPlaybackState(true);
    savePersistedPlayerState({ songId: currentSong.id, userPaused: false });
    emitMusicState();
    if (audio && !audio.muted) {
      fadeAudioVolume(audio, 0, DEFAULT_AUDIO_VOLUME, 240);
    }
  }

  function handleAudioPause() {
    clearAudioLoadTimeout();
    isLoading = false;
    isPlaying = false;
    updateMediaSessionPlaybackState(false);
    emitMusicState();
    if (audio && currentSong.id) {
      savePersistedPlayerState({
        songId: currentSong.id,
        currentTime: Math.floor(audio.currentTime),
      });
    }
  }

  function handleTimeUpdate() {
    if (!audio) return;
    if (isLoading && !audio.paused && audio.readyState >= 3) {
      markAudioReady();
    }
    if (!isDraggingProgress) currentTime = audio.currentTime;
    const wholeSeconds = Math.floor(audio.currentTime);
    if (Math.abs(wholeSeconds - lastSavedTime) >= 2) {
      lastSavedTime = wholeSeconds;
      savePersistedPlayerState({
        songId: currentSong.id,
        currentTime: wholeSeconds,
      });
    }
  }

  function handleAudioEnded() {
    if (isRepeating === 1 && audio) {
      audio.currentTime = 0;
      currentTime = 0;
      lastSavedTime = 0;
      audio.play().catch((error) => {
        isLoading = false;
        isPlaying = false;
        if (error?.name === "NotAllowedError") {
          showErrorMessage("浏览器阻止了自动播放，请点击播放按钮开始");
        } else if (error?.name !== "AbortError") {
          handlePlaybackFailure(
            `${"当前歌曲加载失败，正在尝试下一首"} - ${currentSong.title}`,
            true,
          );
        }
      });
      return;
    }

    if (isRepeating === 2 || isShuffled) {
      nextSong(true);
      return;
    }

    isPlaying = false;
  }

  let errorTimer: ReturnType<typeof setTimeout> | undefined;

  function showErrorMessage(message: string) {
    clearTimeout(errorTimer);
    errorMessage = message;
    showError = true;
    errorTimer = setTimeout(() => {
      showError = false;
    }, 6000);
  }

  function hideError() {
    clearTimeout(errorTimer);
    errorTimer = undefined;
    showError = false;
  }

  function seekToClientX(clientX: number) {
    if (!audio || !progressBar) return;
    const effectiveDuration =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration;
    if (!Number.isFinite(effectiveDuration) || effectiveDuration <= 0) return;

    const rect = progressBar.getBoundingClientRect();
    if (rect.width <= 0) return;

    const percent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    const newTime = percent * effectiveDuration;
    currentTime = newTime;

    if (audio.readyState >= 1) {
      audio.currentTime = newTime;
      pendingSeekTime = null;
    } else {
      pendingSeekTime = newTime;
    }
  }

  function handleProgressPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    activeDragCleanup?.();
    isDraggingProgress = true;
    seekToClientX(event.clientX);

    const onPointerMove = (moveEvent: PointerEvent) => {
      seekToClientX(moveEvent.clientX);
    };

    const cleanupDrag = () => {
      isDraggingProgress = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", cleanupDrag);
      window.removeEventListener("pointercancel", cleanupDrag);
      if (activeDragCleanup === cleanupDrag) {
        activeDragCleanup = null;
      }
      if (currentSong.id && duration > 0) {
        lastSavedTime = Math.floor(currentTime);
        savePersistedPlayerState({
          songId: currentSong.id,
          currentTime: lastSavedTime,
        });
      }
    };

    activeDragCleanup = cleanupDrag;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", cleanupDrag);
    window.addEventListener("pointercancel", cleanupDrag);
  }

  function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  onMount(() => {
    const cleanups: Array<() => void> = [];
    isHidden = !initialOpen;
    const persisted = loadPersistedPlayerState();
    if (typeof persisted.isShuffled === "boolean") {
      isShuffled = persisted.isShuffled;
    }
    if (persisted.isRepeating === 1 || persisted.isRepeating === 2) {
      isRepeating = persisted.isRepeating;
    }
    if (typeof persisted.userPaused === "boolean") {
      userPaused = persisted.userPaused;
    }
    if (audio) {
      audio.volume = DEFAULT_AUDIO_VOLUME;
      audio.muted = false;
    }
    if (initialAutoPlay) {
      passiveAutoPlayActive = initialAutoPlay === "passive";
      userPaused = false;
      void lazyLoadPlaylist(true);
    } else if (initialOpen) {
      void lazyLoadPlaylist(false);
    }

    const handleResize = () => queueSongTitleMeasure();
    window.addEventListener("resize", handleResize);
    cleanups.push(() => window.removeEventListener("resize", handleResize));

    let fontMeasureActive = true;
    cleanups.push(() => {
      fontMeasureActive = false;
    });
    if ("fonts" in document && document.fonts) {
      document.fonts.addEventListener?.("loadingdone", handleResize);
      cleanups.push(() =>
        document.fonts.removeEventListener?.("loadingdone", handleResize),
      );
      void document.fonts.ready.then(() => {
        if (fontMeasureActive) queueSongTitleMeasure();
      });
    }

    if ("ResizeObserver" in window && songTitleViewport) {
      const titleObserver = new ResizeObserver(() => queueSongTitleMeasure());
      titleObserver.observe(songTitleViewport);
      cleanups.push(() => titleObserver.disconnect());
    }

    cleanups.push(
      bindPlayerDocumentEvents({
        getPlayerRoot: () => playerRoot,
        getPlaylistPanel: () => playlistPanel,
        isPlaylistOpen: () => showPlaylist,
        closePlaylist,
      }),
    );

    cleanups.push(
      bindMediaSessionHandlers({
        onPlay: () => {
          if (!isPlaying) togglePlay();
        },
        onPause: () => {
          if (isPlaying) togglePlay();
        },
        onPrevious: previousSong,
        onNext: () => nextSong(true),
        onSeekTo: (time) => {
          const effectiveDuration =
            audio && Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : duration;
          if (audio && effectiveDuration > 0) {
            const clamped = Math.min(Math.max(time, 0), effectiveDuration);
            currentTime = clamped;
            if (audio.readyState >= 1) {
              audio.currentTime = clamped;
              pendingSeekTime = null;
            } else {
              pendingSeekTime = clamped;
            }
            lastSavedTime = Math.floor(clamped);
            savePersistedPlayerState({
              songId: currentSong.id,
              currentTime: lastSavedTime,
            });
          }
        },
      }),
    );

    const handleOverlayOpen = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      if (source !== "music-playlist" && showPlaylist) {
        showPlaylist = false;
      }
    };
    window.addEventListener("dionys:overlay-open", handleOverlayOpen);
    cleanups.push(() =>
      window.removeEventListener("dionys:overlay-open", handleOverlayOpen),
    );

    const handlePlayTrackRequest = async (event: Event) => {
      const requestedId = (
        event as CustomEvent<{ id?: string | number }>
      ).detail?.id;
      if (requestedId === undefined || requestedId === null) return;
      clearPassiveRetry();
      userPaused = false;
      if (!playlistLoaded || playlist.length === 0) {
        initialSongId = requestedId;
        await lazyLoadPlaylist(true);
        return;
      }
      const targetIndex = playlist.findIndex(
        (song) => String(song.id) === String(requestedId),
      );
      if (targetIndex < 0) return;
      if (targetIndex === currentIndex && isPlaying) {
        audio?.pause();
      } else if (targetIndex === currentIndex && !isPlaying) {
        await togglePlay();
      } else {
        playSong(targetIndex, true);
      }
    };
    window.addEventListener("dionys:music-play-track", handlePlayTrackRequest);
    cleanups.push(() =>
      window.removeEventListener(
        "dionys:music-play-track",
        handlePlayTrackRequest,
      ),
    );

    return () => {
      document.documentElement.removeAttribute("data-music-playing");
      clearPassiveRetry();
      activeDragCleanup?.();
      cancelAudioFade();
      clearAudioLoadTimeout();
      clearLoadSongTimeout();
      clearTimeout(skipTimeout);
      clearTimeout(errorTimer);
      cleanups.forEach((cleanup) => cleanup());
    };
  });
</script>

<audio
  bind:this={audio}
  on:play={handleAudioPlay}
  on:playing={markAudioReady}
  on:pause={handleAudioPause}
  on:timeupdate={handleTimeUpdate}
  on:ended={handleAudioEnded}
  on:error={handleLoadError}
  on:loadedmetadata={handleLoadSuccess}
  on:loadeddata={handleLoadSuccess}
  on:canplay={markAudioReady}
  on:waiting={handleAudioWaiting}
  preload="none"
></audio>

{#if musicPlayerConfig.enable}
  <div
    bind:this={playerRoot}
    class="music-player fixed z-50 transition-all duration-300 ease-in-out"
    class:hidden-mode={isHidden}
  >
    <MusicMiniToggle
      {isHidden}
      {isPlaying}
      {isLoading}
      songTitle={currentSong.title}
      songArtist={currentSong.artist}
      {trackNumber}
      {progressPercent}
      ariaLabel={isPlaying && currentSong.title
        ? `展开音乐播放器（正在播放：${currentSong.title}）`
        : "显示音乐播放器"}
      onToggle={toggleHidden}
    />

    <div
      class="music-player-stack"
      class:is-hidden={isHidden}
    >
      {#if showError}
        <div class="music-error-toast" role="alert">
          <div class="music-error-surface flex items-center gap-2.5 animate-slide-up">
            <Icon icon="material-symbols:error" class="text-lg shrink-0 text-[#e83625]" />
            <span class="text-xs leading-relaxed flex-1 text-white/95">{errorMessage}</span>
            <button
              type="button"
              on:click={hideError}
              class="w-10 h-10 md:w-9 md:h-9 flex items-center justify-center text-white/70 hover:text-white transition-colors shrink-0"
              aria-label="关闭"
            >
              <Icon icon="material-symbols:close" class="text-base" />
            </button>
          </div>
        </div>
      {/if}

      <MusicPlaylistDrawer
        bind:panelRef={playlistPanel}
        restoreFocusEl={playlistToggleButton}
        show={showPlaylist && !isHidden}
        {playlist}
        {currentIndex}
        {isPlaying}
        {brokenSongs}
        titleLabel={"播放列表"}
        unavailableLabel={"音乐暂不可用"}
        retryLaterLabel={"该歌曲暂未提供离线版本，请稍后重试"}
        {getAssetPath}
        onClose={togglePlaylist}
        onSelect={(index) => playSong(index)}
      />

      <div
        class="expanded-player"
        class:is-playing={isPlaying && !isLoading}
        class:is-hidden={isHidden}
        class:opacity-0={isHidden}
        class:scale-95={isHidden}
        class:pointer-events-none={isHidden}
        aria-hidden={isHidden}
        use:syncInert={isHidden}
      >
        <div class="expanded-player-surface">
          <div class="deck-cover" class:is-playing={isPlaying && !isLoading}>
            {#if currentCoverSrc}
              <img
                src={currentCoverSrc}
                alt={`${currentSong.title} 封面`}
                decoding="async"
                class="deck-cover-img"
              />
            {:else}
              <div class="deck-cover-empty">
                <Icon
                  icon="material-symbols:album-outline"
                  class="text-lg text-(--primary)"
                />
              </div>
            {/if}
          </div>

          <div class="deck-info">
            <div
              bind:this={songTitleViewport}
              class="song-title"
              class:is-scrolling={shouldScrollSongTitle}
              title={currentSong.title}
            >
              <span bind:this={songTitleText} class="song-title-text">
                {currentSong.title}
              </span>
            </div>
            <div class="deck-meta-bar">
              <div class="song-artist truncate">
                {currentSong.artist}
              </div>
              <div
                class="progress-bar group relative flex-1 py-2.5 -my-2.5 cursor-pointer select-none touch-none"
                bind:this={progressBar}
                on:pointerdown|stopPropagation={handleProgressPointerDown}
                on:click|stopPropagation
                on:keydown={(e) => {
                  const SEEK_STEP_SECONDS = 5;
                  let newTime: number | null = null;
                  switch (e.key) {
                    case "ArrowLeft":
                      e.preventDefault();
                      newTime = currentTime - SEEK_STEP_SECONDS;
                      break;
                    case "ArrowRight":
                      e.preventDefault();
                      newTime = currentTime + SEEK_STEP_SECONDS;
                      break;
                    case "Home":
                      e.preventDefault();
                      newTime = 0;
                      break;
                    case "End":
                      e.preventDefault();
                      newTime = duration;
                      break;
                    case "Enter":
                    case " ":
                      e.preventDefault();
                      void togglePlay();
                      return;
                  }
                  if (newTime !== null && audio && duration > 0) {
                    const clamped = Math.min(Math.max(newTime, 0), duration);
                    currentTime = clamped;
                    if (audio.readyState >= 1) {
                      audio.currentTime = clamped;
                      pendingSeekTime = null;
                    } else {
                      pendingSeekTime = clamped;
                    }
                    lastSavedTime = Math.floor(clamped);
                    savePersistedPlayerState({
                      songId: currentSong.id,
                      currentTime: lastSavedTime,
                    });
                  }
                }}
                role="slider"
                tabindex="0"
                aria-label={"播放进度"}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={Math.round(progressPercent)}
                aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
              >
                <div class="progress-track">
                  <div
                    class="progress-fill"
                    style="width: {progressPercent}%"
                  >
                    <span class="progress-thumb" aria-hidden="true"></span>
                  </div>
                </div>
              </div>
              <div class="progress-times-inline tabular-nums shrink-0">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>
            </div>
          </div>

          <div class="controls">
            <button
              type="button"
              class="player-icon-btn w-10 h-10 md:w-9 md:h-9 shrink-0"
              class:is-accent={!isShuffled || isRepeating === 1}
              aria-label={isShuffled
                ? "随机播放"
                : isRepeating === 1
                  ? "单曲循环"
                  : "列表循环"}
              title={modeLabel}
              on:click|stopPropagation={toggleRepeat}
            >
              {#if isShuffled}
                <Icon icon="material-symbols:shuffle" class="text-[1rem]" />
              {:else if isRepeating === 1}
                <Icon icon="material-symbols:repeat-one" class="text-[1rem]" />
              {:else}
                <Icon icon="material-symbols:repeat" class="text-[1rem]" />
              {/if}
            </button>

            <button
              type="button"
              class="player-icon-btn w-10 h-10 md:w-9 md:h-9 shrink-0"
              on:click={previousSong}
              aria-label={"上一首"}
              disabled={playlist.length <= 1}
            >
              <Icon icon="material-symbols:skip-previous" class="text-lg" />
            </button>

            <button
              type="button"
              class="play-hero-btn shrink-0"
              aria-label={isPlaying
                ? "暂停"
                : isLoading && playlist.length > 0
                  ? "取消加载"
                  : "播放"}
              disabled={isLoading && playlist.length === 0}
              on:click|stopPropagation={togglePlay}
            >
              {#if isLoading}
                <Icon
                  icon="material-symbols:progress-activity"
                  class="text-lg orb-loading-icon"
                />
              {:else if isPlaying}
                <Icon icon="material-symbols:pause" class="text-[1.2rem]" />
              {:else}
                <Icon
                  icon="material-symbols:play-arrow"
                  class="text-[1.3rem] translate-x-[1px]"
                />
              {/if}
            </button>

            <button
              type="button"
              class="player-icon-btn w-10 h-10 md:w-9 md:h-9 shrink-0"
              aria-label={"下一首"}
              on:click={() => nextSong()}
              disabled={playlist.length <= 1}
            >
              <Icon icon="material-symbols:skip-next" class="text-lg" />
            </button>

            <button
              bind:this={playlistToggleButton}
              type="button"
              class="player-icon-btn w-10 h-10 md:w-9 md:h-9 flex items-center justify-center shrink-0"
              class:is-accent={showPlaylist}
              aria-label={"播放列表"}
              aria-expanded={showPlaylist}
              on:click={togglePlaylist}
              title={"播放列表"}
            >
              <Icon icon="material-symbols:queue-music" class="text-[1.05rem]" />
            </button>

            <span class="controls-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="player-icon-btn w-10 h-10 md:w-9 md:h-9 flex items-center justify-center shrink-0"
              aria-label={"收起音乐播放器"}
              on:click={toggleHidden}
              title={"收起音乐播放器"}
            >
              <Icon
                icon="material-symbols:keyboard-arrow-down-rounded"
                class="text-lg"
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
