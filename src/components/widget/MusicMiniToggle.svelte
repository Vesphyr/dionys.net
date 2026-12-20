<script lang="ts">
  import Icon from "../misc/Icon.svelte";

  export let isHidden = true;
  export let isPlaying = false;
  export let isLoading = false;
  export let songTitle = "";
  export let songArtist = "";
  export let cover = "";
  export let trackNumber = "";
  export let progressPercent = 0;
  export let ariaLabel = "显示音乐播放器";
  export let onToggle: () => void = () => {};

  const RING_RADIUS = 26;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  $: clampedProgress = Math.min(100, Math.max(0, progressPercent || 0));
  $: dashOffset = RING_CIRCUMFERENCE * (1 - clampedProgress / 100);
</script>

<div
  class="orb-player flex items-center justify-center"
  class:playing={isPlaying && !isLoading}
  class:is-hidden={!isHidden}
  class:opacity-0={!isHidden}
  class:scale-90={!isHidden}
  class:pointer-events-none={!isHidden}
  on:click={onToggle}
  on:keydown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onToggle();
    }
  }}
  role="button"
  tabindex={isHidden ? 0 : -1}
  aria-hidden={!isHidden}
  aria-label={ariaLabel}
>
  <svg
    class="orb-progress-ring"
    viewBox="0 0 60 60"
    aria-hidden="true"
  >
    <circle
      class="orb-progress-track"
      cx="30"
      cy="30"
      r={RING_RADIUS}
      fill="none"
    />
    <circle
      class="orb-progress-fill"
      cx="30"
      cy="30"
      r={RING_RADIUS}
      fill="none"
      stroke-dasharray={RING_CIRCUMFERENCE}
      stroke-dashoffset={dashOffset}
    />
  </svg>

  <svg
    class="orb-progress-square"
    viewBox="0 0 60 60"
    aria-hidden="true"
  >
    <rect
      class="orb-progress-sq-track"
      x="2"
      y="2"
      width="56"
      height="56"
      fill="none"
    />
    <rect
      class="orb-progress-sq-fill"
      x="2"
      y="2"
      width="56"
      height="56"
      fill="none"
      pathLength="100"
      stroke-dasharray="100"
      stroke-dashoffset={100 - clampedProgress}
    />
  </svg>

  {#if songTitle}
    <span
      class="orb-now-playing hidden md:inline-flex items-center gap-2"
      aria-hidden="true"
    >
      <span class="orb-status-mark" class:is-active={isPlaying && !isLoading}></span>
      {#if trackNumber}
        <span class="orb-track-num tabular-nums">{trackNumber}</span>
      {/if}
      <span class="orb-track-title truncate max-w-[10.5rem]">{songTitle}</span>
      {#if songArtist}
        <span class="orb-track-sep">·</span>
        <span class="orb-track-artist truncate max-w-[6.5rem]">{songArtist}</span>
      {/if}
    </span>
  {/if}

  {#if isLoading}
    <Icon
      icon="material-symbols:progress-activity"
      class="orb-loading-icon text-(--primary) text-2xl"
    />
  {:else if cover}
    <div class="orb-vinyl-disc" class:is-spinning={isPlaying && !isLoading}>
      <img src={cover} alt="" decoding="async" class="orb-vinyl-label" />
      <span class="orb-vinyl-spindle" aria-hidden="true"></span>
    </div>
    {#if isPlaying}
      <span class="orb-eq-badge" aria-hidden="true">
        <span class="orb-eq-bar" style="animation-delay: 0s;"></span>
        <span class="orb-eq-bar" style="animation-delay: 0.22s;"></span>
        <span class="orb-eq-bar" style="animation-delay: 0.44s;"></span>
      </span>
    {/if}
  {:else}
    <div class="orb-waveform" aria-hidden="true">
      <span
        class="hidden-player-bar"
        class:is-paused={!isPlaying}
        style="height: 0.7rem; animation-delay: 0s; animation-duration: 1.8s;"
      ></span>
      <span
        class="hidden-player-bar"
        class:is-paused={!isPlaying}
        style="height: 1.25rem; animation-delay: 0.3s; animation-duration: 2.1s;"
      ></span>
      <span
        class="hidden-player-bar"
        class:is-paused={!isPlaying}
        style="height: 0.9rem; animation-delay: 0.6s; animation-duration: 1.6s;"
      ></span>
      <span
        class="hidden-player-bar"
        class:is-paused={!isPlaying}
        style="height: 1.1rem; animation-delay: 0.9s; animation-duration: 2.3s;"
      ></span>
    </div>
  {/if}
</div>
