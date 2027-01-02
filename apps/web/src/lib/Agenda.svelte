<script lang="ts">
  import Free from './Free.svelte';
  import Row from './Row.svelte';
  import type { Calendar } from './calendar.svelte.ts';
  import { dayName, longDay, near, type Day } from './dates.ts';
  import { long, on, type Gap, type Hit } from './events.ts';
  let { calendar, day, open, plan, past = true }: { calendar: Calendar; day: Day; open: (h: Hit) => void; plan: (g: Gap) => void; past?: boolean } = $props();

  const gap = $derived(calendar.free(day));
  const hits = $derived(calendar.hits.filter((h) => on(h, day) && (past || day !== calendar.now.day || long(h) || h.end.minute > calendar.now.minute)).sort((a, b) => Number(long(b)) - Number(long(a)) || a.start.minute - b.start.minute));
  const before = $derived(gap ? hits.filter((h) => long(h) || h.start.minute < gap.start.minute) : hits);
  const name = $derived(near(day, calendar.now.day));
</script>

<h2 class="heading"><b>{name}</b> <span>{name === dayName(day) ? longDay(day).split(', ')[1] : longDay(day)}</span></h2>
{#each before as hit (hit.key)}<Row {hit} {open} {day} />{/each}
{#if gap}<Free {gap} {plan} />{/if}
{#each hits.slice(before.length) as hit (hit.key)}<Row {hit} {open} {day} />{/each}
{#if !hits.length && !gap}<p class="quiet">Nothing planned.</p>{/if}
