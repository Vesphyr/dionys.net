<script lang="ts">
  import Icon from "@iconify/svelte";
  // 离线注册播放器用到的 16 个图标（构建期从 @iconify-json 提取，见
  // scripts/extract-music-icons.py），避免运行时请求 api.iconify.design。
  import "./music-icons";
  import { onMount, tick } from "svelte";
  import { musicPlayerConfig } from "../../config";
  import Key from "../../i18n/i18nKey";
  import { i18n } from "../../i18n/translation";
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

  let playlistEndpoint = musicPlayerConfig.playlistEndpoint;
  const DEFAULT_AUDIO_VOLUME = 0.8;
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
  let volume = DEFAULT_AUDIO_VOLUME;
  let isMuted = false;
  let previousVolume = DEFAULT_AUDIO_VOLUME;
  const VOLUME_STORAGE_KEY = "dionys:music-volume";

  let currentSong: Song = createSong({
    title: i18n(Key.musicPlayerLoading),
    artist: i18n(Key.unknownArtist),
  });
  let playlist: Song[] = [];
  let currentIndex = 0;
  let brokenSongs: Set<number> = new Set();

  let audio: HTMLAudioElement;
  let progressBar: HTMLElement;
  let playerRoot: HTMLDivElement;
  let playlistPanel: HTMLDivElement;
  let playlistCloseButton: HTMLButtonElement;
  let songTitleViewport: HTMLDivElement;
  let songTitleText: HTMLSpanElement;
  let shouldScrollSongTitle = false;
  let songTitleMeasureToken = 0;
  let audioLoadTimeout: ReturnType<typeof setTimeout> | undefined;
  let loadSongTimeout: ReturnType<typeof setTimeout> | undefined;
  let skipTimeout: ReturnType<typeof setTimeout> | undefined;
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

  function setPlayerFallback(
    title: string,
    artist = i18n(Key.musicPlayerRetryLater),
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

  function startAudioLoadTimeout() {
    clearAudioLoadTimeout();
    const loadingSongUrl = currentSong.url;
    audioLoadTimeout = setTimeout(() => {
      if (!isLoading || currentSong.url !== loadingSongUrl) return;
      handlePlaybackFailure(
        `${i18n(Key.musicPlayerErrorSong)} - ${currentSong.title}`,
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
        `${i18n(Key.musicPlayerSkipSong)} - ${currentSong.title}`,
      );
      skipTimeout = setTimeout(() => {
        skipTimeout = undefined;
        nextSong(true);
      }, 800);
      return;
    }

    if (failedPlaybackAttempts > SKIP_FAILURE_THRESHOLD) {
      showErrorMessage(i18n(Key.musicPlayerSkipMultiple));
    } else {
      showErrorMessage(message);
    }

    willAutoPlay = false;
  }

  async function fetchMetingPlaylist(): Promise<boolean> {
    if (!playlistEndpoint) {
      setPlayerFallback(i18n(Key.musicPlayerUnavailable));
      return false;
    }

    isLoading = true;
    try {
      playlist = await fetchLocalPlaylistSongs({
        endpoint: playlistEndpoint,
        unknownSongLabel: i18n(Key.unknownSong),
        unknownArtistLabel: i18n(Key.unknownArtist),
      });

      if (playlist.length > 0) {
        willAutoPlay = true;
        loadSong(playlist[0]);
        return true;
      } else {
        setPlayerFallback(i18n(Key.musicPlayerErrorEmpty));
        showErrorMessage(i18n(Key.musicPlayerErrorEmpty));
      }
    } catch (_error) {
      setPlayerFallback(i18n(Key.musicPlayerUnavailable));
      showErrorMessage(i18n(Key.musicPlayerErrorPlaylist));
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
      setPlayerFallback(i18n(Key.musicPlayerUnavailable));
      showErrorMessage(i18n(Key.musicPlayerRetryLater));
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
          handlePlaybackFailure(i18n(Key.musicPlayerRetryLater), false);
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
    const onCanPlay = () => {
      audio.removeEventListener("canplay", onCanPlay);
      attemptPlayback();
    };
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
        return;
      }
      audio.pause();
      return;
    }

    playCurrentAudio();
  }

  function togglePlaylist() {
    if (!playlistLoaded) {
      lazyLoadPlaylist();
    }

    showPlaylist = !showPlaylist;
    if (showPlaylist) {
      tick().then(() => {
        playlistCloseButton?.focus();
      });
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
      return;
    }
    if (isRepeating === 2) {
      // 循环播放 → 单曲循环
      isRepeating = 1;
      return;
    }
    // 单曲循环 → 随机播放
    isShuffled = true;
    isRepeating = 2;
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

    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    currentSong = { ...song };
    currentTime = 0;
    duration = song.duration ?? 0;
    clearAudioLoadTimeout();
    clearLoadSongTimeout();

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
      `${i18n(Key.musicPlayerErrorSong)} - ${currentSong.title}`,
      shouldContinue,
    );
  }

  function handleAudioWaiting() {
    if (!isPlaying || !currentSong.url) return;
    isLoading = true;
    startAudioLoadTimeout();
  }

  function handleAudioPause() {
    clearAudioLoadTimeout();
    isLoading = false;
    isPlaying = false;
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

  function applyVolume(nextVolume: number) {
    const clamped = Math.min(Math.max(nextVolume, 0), 1);
    volume = clamped;
    isMuted = clamped === 0;
    if (clamped > 0) {
      previousVolume = clamped;
    }
    if (audio) {
      audio.volume = clamped;
      audio.muted = isMuted;
    }
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
  }

  function toggleMute() {
    if (isMuted || volume === 0) {
      applyVolume(previousVolume > 0 ? previousVolume : DEFAULT_AUDIO_VOLUME);
    } else {
      previousVolume = volume;
      applyVolume(0);
    }
  }

  function handleVolumeInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    applyVolume(Number(target.value));
  }

  onMount(() => {
    const cleanups: Array<() => void> = [];
    isHidden = true;
    try {
      const saved = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) {
        volume = saved;
        isMuted = saved === 0;
        if (saved > 0) previousVolume = saved;
      }
    } catch {
      // Ignore storage errors
    }
    if (audio) {
      audio.volume = volume;
      audio.muted = isMuted;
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
          if (audio) audio.muted = false;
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

    scheduleInitialPlaylistLoad({
      enabled: musicPlayerConfig.enable,
      isMobileViewport: window.innerWidth < 768,
      lazyLoadPlaylist,
    });

    return () => {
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
  src={getAssetPath(currentSong.url)}
  on:play={() => (isPlaying = true)}
  on:playing={markAudioReady}
  on:pause={handleAudioPause}
  on:timeupdate={() => {
    if (!isDraggingProgress) currentTime = audio.currentTime;
  }}
  on:ended={handleAudioEnded}
  on:error={handleLoadError}
  on:loadedmetadata={handleLoadSuccess}
  on:loadeddata={handleLoadSuccess}
  on:canplay={markAudioReady}
  on:waiting={handleAudioWaiting}
  on:stalled={handleAudioWaiting}
  preload="auto"
></audio>

{#if musicPlayerConfig.enable}
  {#if showError}
    <div class="fixed bottom-20 right-4 z-[60] max-w-sm">
      <div
        class="bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-slide-up"
      >
        <Icon icon="material-symbols:error" class="text-xl shrink-0" />
        <span class="text-sm flex-1">{errorMessage}</span>
        <button
          on:click={hideError}
          class="text-white/80 hover:text-white transition-colors"
          aria-label="Close"
        >
          <Icon icon="material-symbols:close" class="text-lg" />
        </button>
      </div>
    </div>
  {/if}

  <div
    bind:this={playerRoot}
    class="music-player fixed right-4 z-50 transition-all duration-300 ease-in-out"
    style="bottom: calc(2rem + env(safe-area-inset-bottom, 0px));"
    class:hidden-mode={isHidden}
  >
    <div
      class="orb-player rounded-xl flex items-center justify-center"
      class:playing={isPlaying && !isLoading}
      class:opacity-0={!isHidden}
      class:scale-0={!isHidden}
      class:pointer-events-none={!isHidden}
      on:click={toggleHidden}
      on:keydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleHidden();
        }
      }}
      role="button"
      tabindex="0"
      aria-label={i18n(Key.musicPlayerShow)}
    >
      {#if currentSong.title}
        <span class="orb-now-playing hidden md:inline-flex items-center gap-1.5" aria-hidden="true">
          <span class="w-1.5 h-1.5 rounded-full bg-(--primary)"></span>
          <span class="truncate max-w-[10rem]">{currentSong.title}</span>
        </span>
      {/if}
      {#if isLoading}
        <Icon
          icon="material-symbols:progress-activity"
          class="hidden-player-icon text-(--primary) text-3xl"
        />
      {:else}
        <div class="flex space-x-1 items-center" aria-hidden="true">
          <div
            class="hidden-player-bar w-1 h-5 rounded-full"
            style="animation-delay: 0s; animation-duration: 2.2s;"
          ></div>
          <div
            class="hidden-player-bar w-1 h-6 rounded-full"
            style="animation-delay: 0.45s; animation-duration: 2.8s;"
          ></div>
          <div
            class="hidden-player-bar w-1 h-4 rounded-full"
            style="animation-delay: 0.9s; animation-duration: 2s;"
          ></div>
        </div>
      {/if}
    </div>

    <div
      class="expanded-player card-base rounded-2xl transition-all duration-500 ease-in-out overflow-hidden"
      style="background: var(--display-panel-bg); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%);"
      class:opacity-0={isHidden}
      class:scale-95={isHidden}
      class:pointer-events-none={isHidden}
    >
      <div
        class="expanded-player-surface p-3"
        style="background: var(--panel-bg); border: 1px solid rgba(201, 168, 97, 0.24); box-shadow: var(--shadow-lg); border-radius: inherit;"
      >
        <div class="flex items-center gap-3 mb-3">
          <div
            class="cover-container relative w-13 h-13 rounded-full overflow-hidden shrink-0 ring-1 ring-white/15"
            class:playing-glow={isPlaying && !isLoading}
          >
            {#if currentSong.cover}
              <img
                src={getAssetPath(currentSong.cover)}
                alt={i18n(Key.musicPlayerCover)}
                decoding="async"
                class="w-full h-full object-cover transition-transform duration-300"
                class:spinning={isPlaying && !isLoading}
                class:animate-pulse={isLoading}
              />
            {:else}
              <div
                class="w-full h-full flex items-center justify-center bg-(--btn-regular-bg) text-(--primary)"
              >
                <Icon icon="material-symbols:album-outline" class="text-2xl" />
              </div>
            {/if}
          </div>

          <div class="flex-1 min-w-0">
            <div
              bind:this={songTitleViewport}
              class="song-title text-base font-bold text-90 mb-0.5"
              class:is-scrolling={shouldScrollSongTitle}
              title={currentSong.title}
            >
              <span bind:this={songTitleText} class="song-title-text">
                {currentSong.title}
              </span>
            </div>
            <div class="song-artist text-sm text-50 truncate">
              {currentSong.artist}
            </div>
            <div class="text-[0.7rem] text-30 mt-0.5">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>

          <div class="flex items-center gap-1">
            <button
              class="btn-plain w-7 h-7 rounded-lg flex items-center justify-center"
              aria-label={i18n(Key.musicPlayerHide)}
              on:click={toggleHidden}
              title={i18n(Key.musicPlayerHide)}
            >
              <Icon icon="material-symbols:visibility-off" class="text-base" />
            </button>
          </div>
        </div>

        <div class="progress-section mb-3">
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
            aria-label={i18n(Key.musicPlayerProgress)}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={duration > 0 ? (currentTime / duration) * 100 : 0}
          >
            <div class="progress-track relative w-full h-1.5 bg-(--btn-regular-bg) rounded-full overflow-visible">
              <div
                class="h-full bg-(--primary) rounded-full transition-[width] duration-75 relative"
                style="width: {duration > 0
                  ? (currentTime / duration) * 100
                  : 0}%"
              >
                <span
                  class="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rotate-45 rounded-[1px] border border-[#c9a861] bg-[#fff7e6] shadow opacity-0 group-hover:opacity-100 transition-opacity"
                ></span>
              </div>
            </div>
          </div>
        </div>

        <div class="controls flex items-center justify-between gap-0.5 px-1">
          <button
            class="btn-plain w-9 h-9 rounded-lg shrink-0"
            aria-label={isShuffled
              ? i18n(Key.musicPlayerShuffle)
              : isRepeating === 1
                ? i18n(Key.musicPlayerRepeatOne)
                : i18n(Key.musicPlayerRepeat)}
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
            class="btn-plain w-9 h-9 rounded-lg shrink-0"
            on:click={previousSong}
            aria-label={i18n(Key.musicPlayerPrevious)}
            disabled={playlist.length <= 1}
          >
            <Icon icon="material-symbols:skip-previous" class="text-lg" />
          </button>

          <button
            class="btn-plain w-9 h-9 rounded-lg shrink-0"
            aria-label={isPlaying
              ? i18n(Key.musicPlayerPause)
              : i18n(Key.musicPlayerPlay)}
            disabled={isLoading}
            on:click|stopPropagation={togglePlay}
          >
            {#if isLoading}
              <Icon icon="material-symbols:progress-activity" class="text-lg" />
            {:else if isPlaying}
              <Icon icon="material-symbols:pause" class="text-lg" />
            {:else}
              <Icon icon="material-symbols:play-arrow" class="text-lg" />
            {/if}
          </button>

          <button
            class="btn-plain w-9 h-9 rounded-lg shrink-0"
            aria-label={i18n(Key.musicPlayerNext)}
            on:click={() => nextSong()}
            disabled={playlist.length <= 1}
          >
            <Icon icon="material-symbols:skip-next" class="text-lg" />
          </button>

          <button
            class="btn-plain w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
            aria-label={i18n(Key.musicPlayerPlaylist)}
            on:click={togglePlaylist}
            title={i18n(Key.musicPlayerPlaylist)}
          >
            <Icon icon="material-symbols:queue-music" class="text-base" />
          </button>
        </div>

        <div class="volume-row mt-2.5 flex items-center gap-2 px-1.5 pt-2 border-t border-white/8">
          <button
            type="button"
            class="btn-plain w-7 h-7 rounded-md flex items-center justify-center shrink-0"
            aria-label={isMuted ? "取消静音" : "静音"}
            title={isMuted ? "取消静音" : "静音"}
            on:click|stopPropagation={toggleMute}
          >
            {#if isMuted || volume === 0}
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/>
              </svg>
            {:else}
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            {/if}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.02"
            value={volume}
            on:input={handleVolumeInput}
            aria-label="音量"
            class="flex-1 h-1 accent-(--primary) cursor-pointer opacity-85 hover:opacity-100"
          />
          <span class="w-8 text-right text-[0.7rem] text-50 tabular-nums select-none">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>
    </div>

    {#if showPlaylist}
      <div
        bind:this={playlistPanel}
        class="playlist-panel animate-slide-up float-panel fixed bottom-19 right-4 w-72 max-h-96 overflow-hidden z-50"
        style="background: var(--display-panel-bg); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%); border-radius: var(--radius-large);"
      >
        <div
          class="playlist-panel-surface"
          style="background: var(--panel-bg); border: 1px solid rgba(201, 168, 97, 0.24); box-shadow: var(--shadow-lg); border-radius: inherit; overflow: hidden;"
        >
          <div
            class="playlist-header flex items-center justify-between p-4 border-b border-(--line-divider)"
          >
            <h3 class="text-lg font-semibold text-90">
              {i18n(Key.musicPlayerPlaylist)}
            </h3>
            <button
              bind:this={playlistCloseButton}
              class="btn-plain w-8 h-8 rounded-lg"
              aria-label="Close playlist"
              on:click={togglePlaylist}
            >
              <Icon icon="material-symbols:close" class="text-lg" />
            </button>
          </div>

          <div class="playlist-content overflow-y-auto max-h-80 hide-scrollbar">
            {#each playlist as song, index}
              <div
                class="playlist-item flex items-center gap-3 p-3 transition-colors"
                class:hover:bg-(--btn-plain-bg-hover)={!brokenSongs.has(
                  song.id,
                )}
                class:cursor-pointer={!brokenSongs.has(song.id)}
                class:opacity-40={brokenSongs.has(song.id)}
                class:bg-(--btn-plain-bg-hover)={index === currentIndex}
                class:text-[var(--primary)]={index === currentIndex}
                on:click={() => !brokenSongs.has(song.id) && playSong(index)}
                on:keydown={(e) => {
                  if (
                    !brokenSongs.has(song.id) &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    playSong(index);
                  }
                }}
                role="button"
                tabindex={brokenSongs.has(song.id) ? -1 : 0}
                aria-label={brokenSongs.has(song.id)
                  ? `${song.title} - unplayable`
                  : `Play ${song.title} - ${song.artist}`}
                aria-disabled={brokenSongs.has(song.id)}
              >
                <div class="w-6 h-6 flex items-center justify-center">
                  {#if brokenSongs.has(song.id)}
                    <Icon
                      icon="material-symbols:block"
                      class="text-(--content-meta) text-base"
                    />
                  {:else if index === currentIndex && isPlaying}
                    <Icon
                      icon="material-symbols:graphic-eq"
                      class="text-(--primary)"
                    />
                  {:else if index === currentIndex}
                    <Icon
                      icon="material-symbols:pause"
                      class="text-(--primary)"
                    />
                  {:else}
                    <span class="text-sm text-(--content-meta)"
                      >{index + 1}</span
                    >
                  {/if}
                </div>

                <div
                  class="w-10 h-10 rounded-lg overflow-hidden bg-(--btn-regular-bg) shrink-0"
                >
                  <img
                    src={getAssetPath(song.cover)}
                    alt={song.title}
                    loading="lazy"
                    decoding="async"
                    class="w-full h-full object-cover"
                  />
                </div>

                <div class="flex-1 min-w-0">
                  <div
                    class="font-medium truncate"
                    class:text-[var(--primary)]={index === currentIndex}
                    class:text-90={index !== currentIndex}
                  >
                    {song.title}
                  </div>
                  <div
                    class="text-sm text-(--content-meta) truncate"
                    class:text-[var(--primary)]={index === currentIndex}
                  >
                    {song.artist}
                  </div>
                </div>
              </div>
            {:else}
              <div class="p-4 text-sm leading-6 text-(--content-meta)">
                <div class="font-medium text-90">
                  {i18n(Key.musicPlayerUnavailable)}
                </div>
                <div>{i18n(Key.musicPlayerRetryLater)}</div>
              </div>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  </div>

  <style>
    @import "../../styles/music-player.css";
  </style>
{/if}
