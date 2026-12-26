<script lang="ts">
  import { PLAYER_ICONS } from "../../constants/player-icons";

  export let icon: string;

  $: iconDef = PLAYER_ICONS[icon];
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
