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
    subtitle: string;
    preview: string;
    accent: string;
  }> = [
    {
      id: "gothic",
      name: "哥特主义",
      subtitle: "尖拱花窗 · 午夜石板",
      preview:
        "linear-gradient(135deg, #211529 0%, #120e1a 55%, #09070d 100%)",
      accent: "#d15b6d",
    },
    {
      id: "baroque",
      name: "巴洛克",
      subtitle: "剧场聚光 · 鎏金丝绒",
      preview:
        "linear-gradient(135deg, #321812 0%, #150a09 55%, #080404 100%)",
      accent: "#e2b254",
    },
    {
      id: "romanticism",
      name: "浪漫主义",
      subtitle: "风暴雾海 · 破云暮光",
      preview:
        "linear-gradient(135deg, #27374d 0%, #141e2c 58%, #0a1018 100%)",
      accent: "#e0a764",
    },
    {
      id: "art-nouveau",
      name: "新艺术运动",
      subtitle: "祖母绿底 · 穆夏藤蔓",
      preview:
        "linear-gradient(135deg, #163329 0%, #0d1d17 58%, #07100d 100%)",
      accent: "#dfb86e",
    },
    {
      id: "song",
      name: "宋画水墨",
      subtitle: "熟宣留白 · 淡墨远山",
      preview:
        "linear-gradient(135deg, #f5efe2 0%, #e7decb 60%, #d7ccb6 100%)",
      accent: "#a83226",
    },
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
          <span
            class="style-swatch"
            style={`background: ${option.preview};`}
            aria-hidden="true"
          >
            <span
              class="style-swatch-dot"
              style={`background: ${option.accent};`}
            ></span>
          </span>
          <span class="style-copy">
            <span class="style-name">{option.name}</span>
            <span class="style-subtitle">{option.subtitle}</span>
          </span>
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
    gap: 0.7rem;
    padding: 0.5rem 0.65rem;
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

  .style-swatch {
    position: relative;
    width: 2.15rem;
    height: 2.15rem;
    border-radius: 0.5rem;
    border: 1px solid rgba(201, 168, 97, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
  }

  .style-swatch-dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 999px;
    box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.22);
  }

  .style-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }

  .style-name {
    font-size: 0.94rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--text-main);
  }

  .style-subtitle {
    font-size: 0.74rem;
    line-height: 1.35;
    color: var(--text-secondary);
    opacity: 0.78;
    margin-top: 0.1rem;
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
