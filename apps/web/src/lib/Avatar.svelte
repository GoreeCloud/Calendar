<script lang="ts">
  import Icon from './Icon.svelte';
  import { tone } from './calendar.svelte.ts';
  let { owner, size = 26 }: { owner: string; size?: number } = $props();
</script>

<span class="avatar {tone(owner)}" style:width="{size}px" style:height="{size}px" style:font-size="{size * 0.42}px" aria-hidden="true">
  {#if owner === 'Everyone'}<Icon name="together" size={size * 0.6} />{:else}{owner[0]}{/if}
</span>
