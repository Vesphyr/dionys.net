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
    title: string;
    backdrop: string;
  }> = [
    {
      id: "space",
      name: "太空艺术",
      title: "太空艺术 · 旋涡星系与冰环",
      backdrop:
        "linear-gradient(135deg, #1d3c7a 0%, #241848 55%, #060b1c 100%)",
    },
    {
      id: "neoclassicism",
      name: "新古典",
      title: "新古典主义 · 象牙列柱",
      backdrop:
        "linear-gradient(135deg, #4b463d 0%, #262528 55%, #0d0d10 100%)",
    },
    {
      id: "constructivism",
      name: "构成主义",
      title: "极简构成主义 · 正交红黑海报",
      backdrop:
        "linear-gradient(90deg, #8a231b 0%, #8a231b 34%, #181716 34%, #111010 100%)",
    },
    {
      id: "romanticism",
      name: "浪漫主义",
      title: "浪漫主义 · 怒海铜霞",
      backdrop:
        "linear-gradient(135deg, #7a3e22 0%, #163246 58%, #07121c 100%)",
    },
  ];

  let activeStyle: ArtStyleId = "space";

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
    border: 1px solid rgba(201, 168, 97, 0.24);
    box-shadow: inset 0 1px 0 rgba(201, 168, 97, 0.14);
  }

  .style-bar-container {
    padding: 0.25rem;
  }

  .style-bar {
    display: flex;
    height: 2.5rem;
    border-radius: 0.5rem;
    overflow: hidden;
    border: 1px solid rgba(201, 168, 97, 0.22);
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
    border-left: 1px solid rgba(201, 168, 97, 0.14);
  }

  .style-segment:hover {
    filter: brightness(1.16);
  }

  .style-segment.selected {
    box-shadow: inset 0 0 0 1px rgba(230, 200, 130, 0.5);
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
