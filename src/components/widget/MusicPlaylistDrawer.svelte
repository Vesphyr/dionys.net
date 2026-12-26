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
  export let restoreFocusEl: HTMLElement | undefined = undefined;

  let closeButton: HTMLButtonElement | undefined;
  let listContainer: HTMLElement | undefined;
  let wasOpen = false;

  function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return "";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function handleDialogKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !panelRef) return;
    const focusables = Array.from(
      panelRef.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [tabindex="0"]:not([aria-disabled="true"])',
      ),
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (event.shiftKey) {
      if (!active || active === first || !panelRef.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !panelRef.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  $: if (show) {
    wasOpen = true;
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
  } else if (wasOpen) {
    wasOpen = false;
    tick().then(() => {
      if (
        restoreFocusEl?.isConnected &&
        !restoreFocusEl.closest("[inert], [aria-hidden='true']")
      ) {
        restoreFocusEl.focus();
      }
    });
  }
</script>

{#if show}
  <div
    bind:this={panelRef}
    class="playlist-panel animate-slide-up"
    role="dialog"
    aria-modal="true"
    aria-label={titleLabel}
    tabindex="-1"
    on:keydown={handleDialogKeydown}
  >
    <div class="playlist-panel-surface">
      <div class="playlist-header">
        <div class="flex items-baseline gap-2 min-w-0">
          <div class="playlist-heading" role="heading" aria-level="2">
            {titleLabel}
          </div>
          {#if playlist.length > 0}
            <span class="playlist-count tabular-nums">
              {playlist.length} 首
            </span>
          {/if}
        </div>
        <button
          bind:this={closeButton}
          type="button"
          class="player-icon-btn w-10 h-10 md:w-9 md:h-9 flex items-center justify-center shrink-0"
          aria-label="关闭播放列表"
          on:click={onClose}
        >
          <Icon icon="material-symbols:close" class="text-base" />
        </button>
      </div>

      <div
        bind:this={listContainer}
        class="playlist-content relative overflow-y-auto hide-scrollbar"
        style="scroll-behavior: auto;"
      >
        {#each playlist as song, index}
          {@const isActive = index === currentIndex}
          {@const isBroken = brokenSongs.has(song.id)}
          {@const dur = formatDuration(song.duration)}
          <button
            type="button"
            data-active-track={isActive ? "true" : undefined}
            class="playlist-item w-full text-left"
            class:is-active={isActive}
            class:is-broken={isBroken}
            disabled={isBroken}
            aria-current={isActive ? "true" : undefined}
            aria-label={isBroken
              ? `${song.title} - 暂不可播放`
              : `播放 ${song.title} - ${song.artist}`}
            on:click={() => !isBroken && onSelect(index)}
          >
            <div class="playlist-index-cell tabular-nums">
              {#if isBroken}
                <Icon
                  icon="material-symbols:block"
                  class="text-(--content-meta) text-sm"
                />
              {:else if isActive && isPlaying}
                <span class="track-mini-eq" aria-hidden="true">
                  <span style="animation-delay: 0s;"></span>
                  <span style="animation-delay: 0.2s;"></span>
                  <span style="animation-delay: 0.4s;"></span>
                </span>
              {:else if isActive}
                <Icon
                  icon="material-symbols:pause"
                  class="text-(--primary-text) text-sm"
                />
              {:else}
                <span>{String(index + 1).padStart(2, "0")}</span>
              {/if}
            </div>

            <div class="playlist-thumb shrink-0">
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
                  class="text-lg text-(--primary)"
                />
              {/if}
            </div>

            <div class="flex-1 min-w-0">
              <div class="playlist-track-title truncate">
                {song.title}
              </div>
              <div class="playlist-track-artist truncate">
                {song.artist}
              </div>
            </div>

            {#if dur}
              <span class="playlist-track-duration tabular-nums shrink-0">
                {dur}
              </span>
            {/if}
          </button>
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
