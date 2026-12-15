<script lang="ts">
  import {
    type ArtStyleId,
    getArtStyle,
    setArtStyle,
  } from "@utils/setting-utils";
  import { onMount } from "svelte";

  const styleOptions: Array<{
    id: ArtStyleId;
    name: string;
  }> = [
    { id: "gothic", name: "哥特主义" },
    { id: "baroque", name: "巴洛克" },
    { id: "romanticism", name: "浪漫主义" },
    { id: "art-nouveau", name: "新艺术运动" },
    { id: "song", name: "宋画水墨" },
  ];

  let activeStyle: ArtStyleId = "gothic";

  function applyStyle(style: ArtStyleId) {
    activeStyle = style;
    setArtStyle(style);
  }

  onMount(() => {
    activeStyle = getArtStyle();
    document.documentElement.setAttribute("data-art-style", activeStyle);
  });
</script>

<div
  id="art-style-setting"
  class="float-panel float-panel-closed absolute transition-opacity w-72 right-4 px-4 py-4"
  style="border-radius: var(--radius-large);"
>
  <div class="art-style-surface">
    <div class="flex flex-row gap-2 mb-3 items-center justify-between">
      <div
        class="flex gap-2 font-bold text-lg text-90 transition relative ml-3
          before:w-1 before:h-4 before:rounded-md before:bg-(--primary)
          before:absolute before:-left-3 before:top-[0.33rem]"
      >
        美术风格
      </div>
    </div>
    <div class="style-list" role="radiogroup" aria-label="选择网站美术风格">
      {#each styleOptions as option}
        <button
          type="button"
          role="radio"
          aria-checked={activeStyle === option.id}
          class="style-option"
          class:selected={activeStyle === option.id}
          on:click={() => applyStyle(option.id)}
        >
          <span class="style-name">{option.name}</span>
          {#if activeStyle === option.id}
            <span class="style-check" aria-hidden="true"></span>
          {/if}
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  #art-style-setting {
    padding: 0 !important;
    overflow: hidden;
  }

  #art-style-setting .art-style-surface {
    border-radius: inherit;
    padding: 1rem;
    border: 1px solid rgba(201, 168, 97, 0.24);
    box-shadow: inset 0 1px 0 rgba(201, 168, 97, 0.14);
  }

  .style-list {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .style-option {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.7rem;
    padding: 0.62rem 0.85rem;
    border-radius: 0.65rem;
    border: 1px solid rgba(201, 168, 97, 0.14);
    background: rgba(255, 255, 255, 0.03);
    text-align: left;
    cursor: pointer;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      transform 0.15s ease;
  }

  .style-option:hover {
    background: rgba(255, 255, 255, 0.07);
    border-color: rgba(201, 168, 97, 0.36);
  }

  .style-option.selected {
    background: color-mix(in oklch, var(--primary) 16%, transparent);
    border-color: color-mix(in oklch, var(--primary) 55%, rgba(201, 168, 97, 0.45));
  }

  .style-name {
    font-size: 0.94rem;
    font-weight: 600;
    line-height: 1.3;
    color: var(--text-main);
  }

  .style-check {
    width: 0.48rem;
    height: 0.48rem;
    border-radius: 999px;
    background: var(--primary);
    box-shadow: 0 0 10px var(--primary);
    flex-shrink: 0;
  }
</style>
