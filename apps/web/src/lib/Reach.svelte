<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import type { Reach } from './calendar.svelte.ts';
  import { monthName, parts } from './dates.ts';
  import { often, type Hit } from './events.ts';
  // A series: for which of its days is this meant?
  let { hit, remove, choose, close }: { hit: Hit; remove: boolean; choose: (r: Reach) => void; close: () => void } = $props();
  const day = $derived(`${monthName(hit.start.day)} ${parts(hit.start.day).day}`);
  const ways = $derived([['one', 'Only this one', day], ['later', 'This and all later ones', `From ${day} on`], ['all', 'All of them', 'Also the earlier ones']] as [Reach, string, string][]);
  let dialog: HTMLDialogElement;
  onMount(() => { dialog.showModal(); return () => dialog.close(); });
</script>

<dialog class="ask" bind:this={dialog} aria-labelledby="ask-name" oncancel={(e) => { e.preventDefault(); e.stopPropagation(); close(); }} onclick={(e) => { e.stopPropagation(); if (e.target === dialog) close(); }}>
  <div>
    <h2 id="ask-name">{remove ? 'Delete which ones?' : 'Change which ones?'}</h2>
    <p class="quiet">{hit.title}, {often(hit).toLowerCase()}</p>
    {#each ways as [way, name, more] (way)}<button class={['field-row', { danger: remove }]} onclick={() => choose(way)}><span>{name}<small>{more}</small></span><Icon name="right" size={18} /></button>{/each}
    <button class="later" onclick={close}>Cancel</button>
  </div>
</dialog>
