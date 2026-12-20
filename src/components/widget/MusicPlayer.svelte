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
    bindAutoplayRecovery,
    bindPlayerDocumentEvents,
    scheduleInitialPlaylistLoad,
  } from "../../scripts/music-player/player-runtime";
  import {
    createSong,
    getAssetPath,
    type Song,
  } from "../../scripts/music-player/player-types";
  import MusicMiniToggle from "./MusicMiniToggle.svelte";
  import MusicPlaylistDrawer from "./MusicPlaylistDrawer.svelte";

  let playlistEndpoint = musicPlayerConfig.playlistEndpoint;
  const DEFAULT_AUDIO_VOLUME = 1;
  const AUDIO_LOAD_TIMEOUT_MS = 12000;
  const SKIP_FAILURE_THRESHOLD = 3;

  let isPlaying = false;
  let isHidden = true;
  let showPlaylist = false;
  let currentTime = 0;
  let duration = 0;
  let isLoading = false;
  let isShuffled = true;
  let isRepeating = 2;
  let errorMessage = "";
  let showError = false;
  let autoplayFailed = false;
  let willAutoPlay = false;
  let playlistLoaded = false;
  let isDraggingProgress = false;
  let pendingSeekTime: number | null = null;
  let userPaused = false;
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
  let songTitleViewport: HTMLDivElement;
  let songTitleText: HTMLSpanElement;
  let shouldScrollSongTitle = false;
  let songTitleMeasureToken = 0;
  let audioLoadTimeout: ReturnType<typeof setTimeout> | undefined;
  let loadSongTimeout: ReturnType<typeof setTimeout> | undefined;
  let skipTimeout: ReturnType<typeof setTimeout> | undefined;
  let pendingCanPlayHandler: (() => void) | null = null;
  let failedPlaybackAttempts = 0;

  function queueSongTitleMeasure() {
    const measureToken = ++songTitleMeasureToken;
    tick().then(() => {
      if (
        measureToken !== songTitleMeasureToken ||
        !songTitleViewport ||
        !songTitleText
      ) {
        return;
      }

      const overflowDistance =
        songTitleText.scrollWidth - songTitleViewport.clientWidth;
      shouldScrollSongTitle = overflowDistance > 2;
      songTitleViewport.style.setProperty(
        "--song-title-scroll-distance",
        `${Math.max(overflowDistance, 0)}px`,
      );
      songTitleViewport.style.setProperty(
        "--song-title-scroll-duration",
        `${Math.min(Math.max(songTitleText.scrollWidth / 28, 8), 20)}s`,
      );
    });
  }

  $: if (currentSong.title) {
    queueSongTitleMeasure();
  }

  $: trackNumber =
    playlist.length > 0 ? String(currentIndex + 1).padStart(2, "0") : "";
  $: trackTotal =
    playlist.length > 0 ? String(playlist.length).padStart(2, "0") : "";
  $: progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  $: modeLabel = isShuffled ? "随机" : isRepeating === 1 ? "单曲" : "循环";
  $: currentCoverSrc = currentSong.cover ? getAssetPath(currentSong.cover) : "";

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

  function clearPendingCanPlay() {
    if (audio && pendingCanPlayHandler) {
      audio.removeEventListener("canplay", pendingCanPlayHandler);
    }
    pendingCanPlayHandler = null;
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

  async function fetchMetingPlaylist(): Promise<boolean> {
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
        currentIndex = savedIndex >= 0 ? savedIndex : 0;
        pendingSeekTime =
          savedIndex >= 0 &&
          typeof persisted.currentTime === "number" &&
          persisted.currentTime > 0
            ? persisted.currentTime
            : null;
        willAutoPlay = !userPaused;
        loadSong(playlist[currentIndex]);
        return true;
      } else {
        setPlayerFallback("播放列表中没有可用歌曲");
        showErrorMessage("播放列表中没有可用歌曲");
      }
    } catch (_error) {
      setPlayerFallback("音乐暂不可用");
      showErrorMessage("获取播放列表失败");
      isLoading = false;
    } finally {
      if (playlist.length === 0) isLoading = false;
    }

    return false;
  }

  function lazyLoadPlaylist(): Promise<boolean> {
    if (playlistLoaded) return Promise.resolve(playlist.length > 0);
    playlistLoaded = true;
    return fetchMetingPlaylist().then((ok) => {
      if (!ok) playlistLoaded = false;
      return ok;
    });
  }

  function playCurrentAudio() {
    if (!audio || !currentSong.url) {
      setPlayerFallback("音乐暂不可用");
      showErrorMessage("该歌曲暂未提供离线版本，请稍后重试");
      return;
    }

    isLoading = true;
    startAudioLoadTimeout();
    const expectedSongId = currentSong.id;

    const attemptPlayback = () => {
      if (!audio || currentSong.id !== expectedSongId) return;

      const playPromise = audio.play();
      if (playPromise === undefined) return;

      playPromise.catch((error) => {
        if (currentSong.id !== expectedSongId) return;
        console.warn("Audio playback was blocked or failed.", error);
        if (error.name === "NotAllowedError" || error.name === "AbortError") {
          // Autoplay blocked, or the media was still buffering (common on
          // mobile): browsers allow MUTED autoplay, so start the track muted
          // so it visibly plays on load; the first interaction unmutes it
          // (recovery handler). Never surface a misleading error toast.
          autoplayFailed = true;
          audio.muted = true;
          audio.play().catch(() => {
            // Even muted play failed (media still buffering) — the recovery
            // handler retries on the next user gesture.
          });
          isLoading = false;
          clearAudioLoadTimeout();
        } else {
          handlePlaybackFailure("该歌曲暂未提供离线版本，请稍后重试", false);
        }
      });
    };

    if (audio.readyState >= 2) {
      attemptPlayback();
      return;
    }

    // audio.load() was just scheduled by loadSong; on mobile the media is
    // almost never ready yet, so an immediate play() is rejected with
    // AbortError and the muted-autoplay fallback never starts. Wait for the
    // canplay event, then attempt playback once the data is buffered.
    clearPendingCanPlay();
    const onCanPlay = () => {
      clearPendingCanPlay();
      attemptPlayback();
    };
    pendingCanPlayHandler = onCanPlay;
    audio.addEventListener("canplay", onCanPlay);
  }

  async function togglePlay() {
    if (!playlistLoaded) {
      const loaded = await lazyLoadPlaylist();
      if (!loaded) return;
      // loadSong 已在 50ms 超时中调度 playCurrentAudio，此处不再重复调用
      return;
    }
    if (!audio || !currentSong.url) return;

    if (isPlaying) {
      // If this is still the muted-autoplay fallback, treat the gesture
      // as "unmute" instead of pausing.
      if (audio.muted) {
        audio.muted = false;
        fadeAudioVolume(audio, 0, DEFAULT_AUDIO_VOLUME, 240);
        return;
      }
      userPaused = true;
      savePersistedPlayerState({
        songId: currentSong.id,
        currentTime: Math.floor(currentTime),
        userPaused: true,
      });
      if (!audio.muted) {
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
      lazyLoadPlaylist();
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
    isHidden = !isHidden;
    if (isHidden) {
      showPlaylist = false;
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

  function previousSong() {
    if (playlist.length <= 1) return;

    // Mirrors nextSong: in shuffle mode pick a random playable track,
    // otherwise walk backwards to the previous playable one, skipping
    // broken songs in both cases.
    let newIndex = currentIndex;
    for (let i = 0; i < playlist.length; i++) {
      if (isShuffled) {
        do {
          newIndex = Math.floor(Math.random() * playlist.length);
        } while (newIndex === currentIndex && playlist.length > 1);
      } else {
        newIndex = newIndex > 0 ? newIndex - 1 : playlist.length - 1;
      }
      if (!brokenSongs.has(playlist[newIndex]?.id)) {
        playSong(newIndex);
        return;
      }
    }
  }

  function nextSong(autoPlay = true) {
    if (playlist.length <= 1) return;

    let newIndex = currentIndex;
    for (let i = 0; i < playlist.length; i++) {
      if (isShuffled) {
        do {
          newIndex = Math.floor(Math.random() * playlist.length);
        } while (newIndex === currentIndex && playlist.length > 1);
      } else {
        newIndex = newIndex < playlist.length - 1 ? newIndex + 1 : 0;
      }
      if (!brokenSongs.has(playlist[newIndex]?.id)) {
        playSong(newIndex, autoPlay);
        return;
      }
    }
  }

  function playSong(index: number, autoPlay = true) {
    if (index < 0 || index >= playlist.length) return;

    willAutoPlay = autoPlay;
    currentIndex = index;
    failedPlaybackAttempts = 0;
    loadSong(playlist[currentIndex]);
  }

  function loadSong(song: Song) {
    if (!song) return;

    clearTimeout(skipTimeout);
    skipTimeout = undefined;
    cancelAudioFade();
    clearPendingCanPlay();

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
      loadSongTimeout = setTimeout(() => {
        if (!audio || currentSong.url !== loadingSongUrl) return;
        audio.load();
        if (shouldStartPlayback) {
          playCurrentAudio();
        }
      }, 50);
      return;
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
    isLoading = true;
    startAudioLoadTimeout();
  }

  function handleAudioPlay() {
    isPlaying = true;
    userPaused = false;
    updateMediaSessionPlaybackState(true);
    savePersistedPlayerState({ songId: currentSong.id, userPaused: false });
    if (audio && !audio.muted) {
      fadeAudioVolume(audio, 0, DEFAULT_AUDIO_VOLUME, 240);
    }
  }

  function handleAudioPause() {
    clearAudioLoadTimeout();
    isLoading = false;
    isPlaying = false;
    updateMediaSessionPlaybackState(false);
  }

  function handleTimeUpdate() {
    if (!audio) return;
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
    if (isRepeating === 1) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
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

  function setProgress(event: MouseEvent) {
    seekToClientX(event.clientX);
  }

  function handleProgressPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    isDraggingProgress = true;
    seekToClientX(event.clientX);

    const onPointerMove = (moveEvent: PointerEvent) => {
      seekToClientX(moveEvent.clientX);
    };

    const onPointerUp = () => {
      isDraggingProgress = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  onMount(() => {
    const cleanups: Array<() => void> = [];
    isHidden = true;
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

    const handleResize = () => queueSongTitleMeasure();
    window.addEventListener("resize", handleResize);
    cleanups.push(() => window.removeEventListener("resize", handleResize));

    cleanups.push(
      bindAutoplayRecovery({
        getAudio: () => audio,
        shouldRecover: () => autoplayFailed,
        onRecovered: () => {
          autoplayFailed = false;
          // Unmute now that the play() succeeded inside a user gesture.
          if (audio) {
            audio.muted = false;
            fadeAudioVolume(audio, 0, DEFAULT_AUDIO_VOLUME, 240);
          }
        },
        onRecoveryFailed: () => {
          // A transient play() rejection (still buffering) is the common case
          // on mobile — keep the recovery armed and stay silent; genuine media
          // failures surface through the audio element's error event instead.
          autoplayFailed = true;
        },
      }),
    );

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
          if (audio && duration > 0) {
            const clamped = Math.min(Math.max(time, 0), duration);
            audio.currentTime = clamped;
            currentTime = clamped;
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

    scheduleInitialPlaylistLoad({
      enabled: musicPlayerConfig.enable,
      isMobileViewport: window.innerWidth < 768,
      lazyLoadPlaylist,
    });

    return () => {
      cancelAudioFade();
      clearAudioLoadTimeout();
      clearLoadSongTimeout();
      clearPendingCanPlay();
      clearTimeout(skipTimeout);
      clearTimeout(errorTimer);
      cleanups.forEach((cleanup) => cleanup());
    };
  });
</script>

<audio
  bind:this={audio}
  src={currentSong.url ? getAssetPath(currentSong.url) : undefined}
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
  on:stalled={handleAudioWaiting}
  preload={currentSong.url ? "auto" : "none"}
></audio>

{#if musicPlayerConfig.enable}
  <div
    bind:this={playerRoot}
    class="music-player fixed right-4 z-50 transition-all duration-300 ease-in-out"
    style="bottom: calc(1.75rem + env(safe-area-inset-bottom, 0px));"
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
      ariaLabel={"显示音乐播放器"}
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
              class="text-white/70 hover:text-white transition-colors shrink-0"
              aria-label="关闭"
            >
              <Icon icon="material-symbols:close" class="text-base" />
            </button>
          </div>
        </div>
      {/if}

      <MusicPlaylistDrawer
        bind:panelRef={playlistPanel}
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
      >
        {#if currentCoverSrc}
          <div class="player-ambient-art" aria-hidden="true">
            <img src={currentCoverSrc} alt="" decoding="async" />
          </div>
        {/if}
        <div class="player-ambient-veil" aria-hidden="true"></div>

        <div class="expanded-player-surface">
          <div class="player-deck-header">
            <div class="player-telemetry">
              <span
                class="player-status-dot"
                class:is-playing={isPlaying && !isLoading}
                aria-hidden="true"
              ></span>
              <span class="deck-chassis-code" aria-hidden="true">DECK //</span>
              <span class="tabular-nums">
                {trackNumber ? `${trackNumber} / ${trackTotal}` : "-- / --"}
              </span>
              <span class="player-mode-sep" aria-hidden="true">·</span>
              <span class="player-mode-label">{modeLabel}</span>
            </div>
            <button
              type="button"
              class="player-icon-btn w-7 h-7 flex items-center justify-center"
              aria-label={"收起音乐播放器"}
              on:click={toggleHidden}
              title={"收起音乐播放器"}
            >
              <Icon
                icon="material-symbols:keyboard-arrow-down-rounded"
                class="text-xl"
              />
            </button>
          </div>

          <div class="player-deck-main">
            <div
              class="turntable-stage shrink-0"
              class:is-playing={isPlaying && !isLoading}
            >
              <div class="turntable-platter">
                <div
                  class="turntable-vinyl"
                  class:spinning={isPlaying && !isLoading}
                  class:animate-pulse={isLoading}
                >
                  {#if currentCoverSrc}
                    <img
                      src={currentCoverSrc}
                      alt={"封面"}
                      decoding="async"
                      class="turntable-label"
                    />
                  {:else}
                    <div class="turntable-label turntable-label-empty">
                      <Icon
                        icon="material-symbols:album-outline"
                        class="text-xl text-(--primary)"
                      />
                    </div>
                  {/if}
                  <span class="turntable-spindle" aria-hidden="true"></span>
                </div>
                <span class="turntable-sheen" aria-hidden="true"></span>
              </div>
              <svg
                class="turntable-tonearm"
                viewBox="0 0 38 64"
                aria-hidden="true"
              >
                <circle
                  cx="29"
                  cy="9"
                  r="5.5"
                  class="tonearm-base"
                />
                <circle cx="29" cy="9" r="2.2" class="tonearm-pivot" />
                <path
                  d="M29 9 L26.5 34 L17.5 48.5"
                  class="tonearm-rod"
                  fill="none"
                />
                <rect
                  x="13.5"
                  y="46.5"
                  width="6"
                  height="9.5"
                  rx="1"
                  transform="rotate(31 16.5 51)"
                  class="tonearm-head"
                />
              </svg>
            </div>

            <div class="flex-1 min-w-0 flex flex-col justify-center">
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
              <div class="song-artist truncate">
                {currentSong.artist}
              </div>
              <div
                class="deck-spectrum"
                class:is-playing={isPlaying && !isLoading}
                aria-hidden="true"
              >
                <span style="animation-delay: 0s; animation-duration: 1.05s;"></span>
                <span style="animation-delay: 0.18s; animation-duration: 0.85s;"></span>
                <span style="animation-delay: 0.36s; animation-duration: 1.2s;"></span>
                <span style="animation-delay: 0.12s; animation-duration: 0.92s;"></span>
                <span style="animation-delay: 0.28s; animation-duration: 1.12s;"></span>
              </div>
            </div>
          </div>

          <div class="progress-section">
            <div
              class="progress-bar group relative flex-1 py-2.5 -my-2.5 cursor-pointer select-none touch-none"
              bind:this={progressBar}
              on:pointerdown|stopPropagation={handleProgressPointerDown}
              on:click|stopPropagation={setProgress}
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
                    newTime = duration / 2;
                    break;
                }
                if (newTime !== null && audio && duration > 0) {
                  const clamped = Math.min(Math.max(newTime, 0), duration);
                  audio.currentTime = clamped;
                  currentTime = clamped;
                }
              }}
              role="slider"
              tabindex="0"
              aria-label={"播放进度"}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progressPercent}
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
            <div class="progress-times tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div class="controls">
            <button
              type="button"
              class="player-icon-btn w-8 h-8 shrink-0"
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
                <Icon icon="material-symbols:shuffle" class="text-[1.05rem]" />
              {:else if isRepeating === 1}
                <Icon icon="material-symbols:repeat-one" class="text-[1.05rem]" />
              {:else}
                <Icon icon="material-symbols:repeat" class="text-[1.05rem]" />
              {/if}
            </button>

            <button
              type="button"
              class="player-icon-btn w-9 h-9 shrink-0"
              on:click={previousSong}
              aria-label={"上一首"}
              disabled={playlist.length <= 1}
            >
              <Icon icon="material-symbols:skip-previous" class="text-xl" />
            </button>

            <button
              type="button"
              class="play-hero-btn shrink-0"
              aria-label={isPlaying ? "暂停" : "播放"}
              disabled={isLoading}
              on:click|stopPropagation={togglePlay}
            >
              {#if isLoading}
                <Icon
                  icon="material-symbols:progress-activity"
                  class="text-xl orb-loading-icon"
                />
              {:else if isPlaying}
                <Icon icon="material-symbols:pause" class="text-[1.35rem]" />
              {:else}
                <Icon
                  icon="material-symbols:play-arrow"
                  class="text-[1.45rem] translate-x-[1px]"
                />
              {/if}
            </button>

            <button
              type="button"
              class="player-icon-btn w-9 h-9 shrink-0"
              aria-label={"下一首"}
              on:click={() => nextSong()}
              disabled={playlist.length <= 1}
            >
              <Icon icon="material-symbols:skip-next" class="text-xl" />
            </button>

            <button
              type="button"
              class="player-icon-btn w-8 h-8 flex items-center justify-center shrink-0"
              class:is-accent={showPlaylist}
              aria-label={"播放列表"}
              aria-expanded={showPlaylist}
              on:click={togglePlaylist}
              title={"播放列表"}
            >
              <Icon icon="material-symbols:queue-music" class="text-[1.1rem]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
