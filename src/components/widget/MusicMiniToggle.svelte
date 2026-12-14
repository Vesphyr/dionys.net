<script lang="ts">
  import Icon from "../misc/Icon.svelte";

  export let isHidden = true;
  export let isPlaying = false;
  export let isLoading = false;
  export let songTitle = "";
  export let ariaLabel = "Show music player";
  export let onToggle: () => void = () => {};
</script>

<div
  class="orb-player rounded-xl flex items-center justify-center"
  class:playing={isPlaying && !isLoading}
  class:opacity-0={!isHidden}
  class:scale-0={!isHidden}
  class:pointer-events-none={!isHidden}
  on:click={onToggle}
  on:keydown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onToggle();
    }
  }}
  role="button"
  tabindex="0"
  aria-label={ariaLabel}
>
  {#if songTitle}
    <span
      class="orb-now-playing hidden md:inline-flex items-center gap-1.5"
      aria-hidden="true"
    >
      <span class="w-1.5 h-1.5 rounded-full bg-(--primary)"></span>
      <span class="truncate max-w-[10rem]">{songTitle}</span>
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
        class:is-paused={!isPlaying}
        style="animation-delay: 0s; animation-duration: 2.2s;"
      ></div>
      <div
        class="hidden-player-bar w-1 h-6 rounded-full"
        class:is-paused={!isPlaying}
        style="animation-delay: 0.45s; animation-duration: 2.8s;"
      ></div>
      <div
        class="hidden-player-bar w-1 h-4 rounded-full"
        class:is-paused={!isPlaying}
        style="animation-delay: 0.9s; animation-duration: 2s;"
      ></div>
    </div>
  {/if}
</div>
