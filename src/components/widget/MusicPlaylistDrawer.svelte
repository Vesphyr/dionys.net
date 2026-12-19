<script lang="ts">
  import Icon from "../misc/Icon.svelte";
  import { tick } from "svelte";
  import type { Song } from "../../scripts/music-player/player-types";

  export let show = false;
  export let playlist: Song[] = [];
  export let currentIndex = 0;
  export let isPlaying = false;
  export let brokenSongs: Set<number> = new Set();
  export let titleLabel = "播放列表";
  export let unavailableLabel = "";
  export let retryLaterLabel = "";
  export let getAssetPath: (path: string) => string = (p) => p;
  export let onClose: () => void = () => {};
  export let onSelect: (index: number) => void = () => {};
  export let panelRef: HTMLElement | undefined = undefined;

  let closeButton: HTMLButtonElement | undefined;
  let listContainer: HTMLElement | undefined;

  $: if (show) {
    tick().then(() => {
      closeButton?.focus();
      const activeEl = listContainer?.querySelector<HTMLElement>(
        '[data-active-track="true"]',
      );
      if (listContainer && activeEl) {
        const itemTop = activeEl.offsetTop;
        const itemBottom = itemTop + activeEl.offsetHeight;
        const viewTop = listContainer.scrollTop;
        const viewBottom = viewTop + listContainer.clientHeight;
        if (itemTop < viewTop) {
          listContainer.scrollTop = itemTop;
        } else if (itemBottom > viewBottom) {
          listContainer.scrollTop = Math.max(
            0,
            itemBottom - listContainer.clientHeight,
          );
        }
      }
    });
  }
</script>

{#if show}
  <div
    bind:this={panelRef}
    class="playlist-panel animate-slide-up fixed right-4 w-72 max-h-96 overflow-hidden z-50 rounded-(--radius-large)"
    style="bottom: calc(12.75rem + env(safe-area-inset-bottom, 0px)); background: var(--display-panel-bg); backdrop-filter: none; -webkit-backdrop-filter: none; border: 1px solid var(--control-surface-border); box-shadow: var(--shadow-lg);"
  >
    <div
      class="playlist-panel-surface"
      style="border-radius: inherit; overflow: hidden;"
    >
      <div
        class="playlist-header flex items-center justify-between p-4 border-b border-(--line-divider)"
      >
        <h3 class="text-lg font-semibold text-90">
          {titleLabel}
        </h3>
        <button
          bind:this={closeButton}
          class="btn-plain w-8 h-8 rounded-lg"
          aria-label="关闭播放列表"
          on:click={onClose}
        >
          <Icon icon="material-symbols:close" class="text-lg" />
        </button>
      </div>

      <div
        bind:this={listContainer}
        class="playlist-content relative overflow-y-auto max-h-80 hide-scrollbar"
        style="scroll-behavior: auto;"
      >
        {#each playlist as song, index}
          <div
            data-active-track={index === currentIndex ? "true" : undefined}
            class="playlist-item flex items-center gap-3 p-3 transition-colors"
            class:hover:bg-(--btn-plain-bg-hover)={!brokenSongs.has(song.id)}
            class:cursor-pointer={!brokenSongs.has(song.id)}
            class:opacity-40={brokenSongs.has(song.id)}
            class:bg-(--btn-plain-bg-hover)={index === currentIndex}
            class:text-[var(--primary)]={index === currentIndex}
            on:click={() => !brokenSongs.has(song.id) && onSelect(index)}
            on:keydown={(e) => {
              if (
                !brokenSongs.has(song.id) &&
                (e.key === "Enter" || e.key === " ")
              ) {
                e.preventDefault();
                onSelect(index);
              }
            }}
            role="button"
            tabindex={brokenSongs.has(song.id) ? -1 : 0}
            aria-label={brokenSongs.has(song.id)
              ? `${song.title} - 暂不可播放`
              : `播放 ${song.title} - ${song.artist}`}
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
                <span class="text-sm text-(--content-meta)">{index + 1}</span>
              {/if}
            </div>

            <div
              class="w-10 h-10 rounded-lg overflow-hidden bg-(--btn-regular-bg) shrink-0 flex items-center justify-center"
            >
              {#if song.cover}
                <img
                  src={getAssetPath(song.cover)}
                  alt={song.title}
                  loading="lazy"
                  decoding="async"
                  class="w-full h-full object-cover"
                />
              {:else}
                <Icon
                  icon="material-symbols:album-outline"
                  class="text-xl text-(--primary)"
                />
              {/if}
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
              {unavailableLabel}
            </div>
            <div>{retryLaterLabel}</div>
          </div>
        {/each}
      </div>
    </div>
  </div>
{/if}
