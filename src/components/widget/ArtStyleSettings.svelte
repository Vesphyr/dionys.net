<script lang="ts">
  import {
    type ArtStyleId,
    DEFAULT_ART_STYLE,
    getArtStyle,
    setArtStyle,
  } from "@utils/setting-utils";
  import { onMount } from "svelte";

  const styleOptions: Array<{
    id: ArtStyleId;
    name: string;
    title: string;
    backdrop: string;
  }> = [
    {
      id: "constructivism",
      name: "构成主义",
      title: "构成主义 · 红楔钢构",
      backdrop:
        "linear-gradient(108deg, #a82419 0%, #a82419 42%, #141212 42%, #090808 100%)",
    },
    {
      id: "space",
      name: "太空艺术",
      title: "太空艺术 · 卡冈图雅黑洞",
      backdrop:
        "linear-gradient(135deg, #133e7a 0%, #3d1c6e 55%, #040818 100%)",
    },
    {
      id: "neoclassicism",
      name: "新古典",
      title: "新古典主义 · 万神殿穹顶",
      backdrop:
        "linear-gradient(135deg, #544632 0%, #242326 55%, #0c0c0e 100%)",
    },
    {
      id: "romanticism",
      name: "浪漫主义",
      title: "浪漫主义 · 怒涛金霞",
      backdrop:
        "linear-gradient(135deg, #8a441e 0%, #144f54 58%, #05111c 100%)",
    },
  ];

  let activeStyle: ArtStyleId = DEFAULT_ART_STYLE;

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
  class="float-panel float-panel-closed absolute transition-opacity w-[22rem] max-w-[calc(100vw-2rem)] right-4 px-4 py-4"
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
    <div class="style-bar-container">
      <div class="style-bar" role="radiogroup" aria-label="选择网站美术风格">
        {#each styleOptions as option}
          <button
            type="button"
            role="radio"
            aria-checked={activeStyle === option.id}
            class="style-segment"
            class:selected={activeStyle === option.id}
            style={`background: ${option.backdrop};`}
            on:click={() => applyStyle(option.id)}
            title={option.title}
          >
            <span class="style-name">{option.name}</span>
          </button>
        {/each}
      </div>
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
    border: 1px solid var(--control-surface-border);
    box-shadow: inset 0 1px 0 var(--editorial-rule);
  }

  .style-bar-container {
    padding: 0.25rem;
  }

  .style-bar {
    display: flex;
    height: 2.5rem;
    border-radius: 0.5rem;
    overflow: hidden;
    border: 1px solid var(--editorial-rule);
  }

  .style-segment {
    flex: 1 1 auto;
    height: 100%;
    border: none;
    padding: 0 0.45rem;
    cursor: pointer;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    white-space: nowrap;
    transition: filter 0.2s ease, box-shadow 0.2s ease;
  }

  .style-segment + .style-segment {
    border-left: 1px solid var(--editorial-rule);
  }

  .style-segment:hover {
    filter: brightness(1.16);
  }

  .style-segment.selected {
    box-shadow: inset 0 0 0 1px var(--primary-text);
  }

  .style-segment::after {
    content: "";
    position: absolute;
    bottom: 0.25rem;
    left: 50%;
    transform: translateX(-50%);
    width: 0;
    height: 0;
    border-left: 0.36rem solid transparent;
    border-right: 0.36rem solid transparent;
    border-bottom: 0.42rem solid #ffffff;
    opacity: 0;
    transition: opacity 0.2s ease;
  }

  .style-segment.selected::after {
    opacity: 1;
  }

  .style-segment .style-name {
    font-size: 0.84rem;
    font-weight: 500;
    color: rgba(255, 255, 255, 0.92);
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.32);
    z-index: 1;
  }
</style>
