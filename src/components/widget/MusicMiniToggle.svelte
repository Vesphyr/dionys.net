<script lang="ts">
  import Icon from "../misc/Icon.svelte";

  export let isHidden = true;
  export let isPlaying = false;
  export let isLoading = false;
  export let songTitle = "";
  export let songArtist = "";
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
  {:else}
    <div
      class="orb-emblem"
      class:is-playing={isPlaying && !isLoading}
      aria-hidden="true"
    >
      <svg class="orb-dial-orbital" viewBox="0 0 44 44" aria-hidden="true">
        <path
          class="orb-dial-arc-outer"
          d="M 26.92 3.65 A 19 19 0 0 1 40.35 26.92"
          fill="none"
        />
        <path
          class="orb-dial-arc-outer"
          d="M 17.08 40.35 A 19 19 0 0 1 3.65 17.08"
          fill="none"
        />
        <path
          class="orb-dial-arc-inner"
          d="M 12.04 10.13 A 15.5 15.5 0 0 1 31.96 10.13"
          fill="none"
        />
        <path
          class="orb-dial-arc-inner"
          d="M 31.96 33.87 A 15.5 15.5 0 0 1 12.04 33.87"
          fill="none"
        />
        <circle class="orb-dial-node" cx="26.92" cy="3.65" r="1.35" />
        <circle class="orb-dial-node" cx="17.08" cy="40.35" r="1.05" />
        <line class="orb-dial-tick" x1="22" y1="1.8" x2="22" y2="4.6" />
        <line class="orb-dial-tick" x1="39.4" y1="22" x2="42.2" y2="22" />
        <line class="orb-dial-tick" x1="22" y1="39.4" x2="22" y2="42.2" />
        <line class="orb-dial-tick" x1="1.8" y1="22" x2="4.6" y2="22" />
      </svg>

      <svg class="orb-dial-bauhaus" viewBox="0 0 44 44" aria-hidden="true">
        <path
          class="orb-bauhaus-bracket"
          d="M 4 9.5 L 4 4 L 9.5 4"
          fill="none"
        />
        <path
          class="orb-bauhaus-bracket"
          d="M 34.5 4 L 40 4 L 40 9.5"
          fill="none"
        />
        <path
          class="orb-bauhaus-bracket"
          d="M 40 34.5 L 40 40 L 34.5 40"
          fill="none"
        />
        <path
          class="orb-bauhaus-bracket"
          d="M 9.5 40 L 4 40 L 4 34.5"
          fill="none"
        />
        <rect
          class="orb-bauhaus-accent"
          x="33.5"
          y="6.5"
          width="3.5"
          height="3.5"
        />
        <line class="orb-bauhaus-rule" x1="6.5" y1="37" x2="14.5" y2="37" />
      </svg>

      <div class="orb-waveform" aria-hidden="true">
        <span
          class="orb-wave-bar orb-wave-bar-1"
          style="animation-delay: 0s; animation-duration: 1.15s;"
        ></span>
        <span
          class="orb-wave-bar orb-wave-bar-2"
          style="animation-delay: 0.22s; animation-duration: 0.92s;"
        ></span>
        <span
          class="orb-wave-bar orb-wave-bar-3"
          style="animation-delay: 0.4s; animation-duration: 1.05s;"
        ></span>
        <span
          class="orb-wave-bar orb-wave-bar-4"
          style="animation-delay: 0.14s; animation-duration: 0.88s;"
        ></span>
        <span
          class="orb-wave-bar orb-wave-bar-5"
          style="animation-delay: 0.32s; animation-duration: 1.22s;"
        ></span>
      </div>
    </div>
  {/if}
</div>
