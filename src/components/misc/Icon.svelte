<script lang="ts">
  import { ICONS } from "../../constants/icons";

  export let icon: string;

  $: iconDef = ICONS[icon];
</script>

{#if iconDef}
  <svg
    viewBox={`0 0 ${iconDef.width} ${iconDef.height}`}
    width="1em"
    height="1em"
    fill="currentColor"
    aria-hidden="true"
    {...$$restProps}
  >
    {@html iconDef.body}
  </svg>
{/if}
