<script lang="ts">
  import Icon from './Icon.svelte';
  import { clock } from './dates.ts';
  import type { Gap } from './events.ts';
  let { gap, plan }: { gap: Gap; plan: (g: Gap) => void } = $props();
</script>

<div class="free"><Icon name="together" /><span>Everyone is free<small>{clock(gap.start.minute)} to {clock(gap.end.minute)}</small></span><button onclick={() => plan(gap)}>Plan</button></div>
