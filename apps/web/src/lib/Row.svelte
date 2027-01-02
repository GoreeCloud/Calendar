<script lang="ts">
  import Avatar from './Avatar.svelte';
  import { tone } from './calendar.svelte.ts';
  import { clock, monthName, near, parts, type Day } from './dates.ts';
  import { long, when, type Hit } from './events.ts';
  // In a list of one day it tells the time, and in what a search found (dated) the day.
  let { hit, open, day = undefined, dated = false, today = 0, word = '' }: { hit: Hit; open: (h: Hit) => void; day?: Day; dated?: boolean; today?: Day; word?: string } = $props();
  const p = $derived(parts(hit.start.day)), at = $derived(word ? hit.title.toLowerCase().indexOf(word.toLowerCase()) : -1);
</script>

<button class={[`row ${tone(hit.owner)}`, { gone: hit.cancelled }]} onclick={() => open(hit)}>
  {#if dated}<span class="time">{monthName(hit.start.day).slice(0, 3)} {p.day}<small>{p.year === parts(today).year ? near(hit.start.day, today) : p.year}</small></span>
  {:else if long(hit)}<span class="time">All day<small>{when(hit) === 'All day' ? '' : when(hit).split(',')[0]}</small></span>
  {:else}<span class="time">{clock(hit.start.minute)}<small>{clock(hit.end.minute)}</small></span>{/if}
  <span class="line"></span>
  <span class="text">{#if at >= 0}{hit.title.slice(0, at)}<mark>{hit.title.slice(at, at + word.length)}</mark>{hit.title.slice(at + word.length)}{:else}{hit.title}{/if}<small>{dated ? when(hit) : hit.owner}{hit.cancelled ? ', cancelled' : ''}</small></span>
  <Avatar owner={hit.owner} />
</button>
