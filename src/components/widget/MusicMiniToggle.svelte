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

  let toggleBtn: HTMLButtonElement | undefined;

  function syncInert(node: HTMLElement, value: boolean) {
    node.inert = value;
    return {
      update(next: boolean) {
        node.inert = next;
      },
    };
  }

  $: clampedProgress = Math.min(100, Math.max(0, progressPercent || 0));
  $: if (!isHidden && typeof document !== "undefined" && toggleBtn === document.activeElement) {
    toggleBtn.blur();
  }
</script>

<button
  bind:this={toggleBtn}
  use:syncInert={!isHidden}
  type="button"
  class="orb-player flex items-center justify-center"
  class:playing={isPlaying && !isLoading}
  class:is-hidden={!isHidden}
  class:opacity-0={!isHidden}
  class:scale-90={!isHidden}
  class:pointer-events-none={!isHidden}
  on:click={onToggle}
  tabindex={isHidden ? 0 : -1}
  aria-hidden={!isHidden}
  aria-label={ariaLabel}
>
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
      <div class="orb-vu-blocks" aria-hidden="true">
        <div class="orb-vu-col orb-vu-col-1">
          <span class="orb-vu-seg is-peak"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
        </div>
        <div class="orb-vu-col orb-vu-col-2">
          <span class="orb-vu-seg is-peak"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
        </div>
        <div class="orb-vu-col orb-vu-col-3">
          <span class="orb-vu-seg is-peak is-steel"></span>
          <span class="orb-vu-seg"></span>
          <span class="orb-vu-seg"></span>
        </div>
      </div>
    </div>
  {/if}
</button>
