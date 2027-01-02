<script lang="ts">
  import { onMount } from 'svelte';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import { tone, type Calendar } from './calendar.svelte.ts';
  import { clock, DAYS, longDay, parts, weekOf } from './dates.ts';
  import { blocks, long, on, ribbons, when, type Block, type Gap, type Hit } from './events.ts';
  import { people } from './household.ts';
  // A week, or one day with the people side by side.
  let { calendar, open, plan, week }: { calendar: Calendar; open: (h: Hit) => void; plan: (g: Gap) => void; week: boolean } = $props();

  const first = $derived(week ? weekOf(calendar.day) : calendar.day), persons = people.filter((p) => p.who === 'person').map((p) => p.id);
  const columns = $derived(week ? [0, 1, 2, 3, 4, 5, 6] : persons.map((_, i) => i));
  const whole = $derived(week ? ribbons(calendar.hits.filter(long), first) : calendar.hits.filter((h) => long(h) && on(h, first)).map((hit, row) => ({ hit, from: 0, to: 2, row, cut: hit.start.day < first, goes: false })));
  const rows = $derived(Math.max(0, ...whole.map((r) => r.row + 1)));
  // Where a block stands, in parts of the whole width.
  const placed = $derived.by(() => {
    if (week) return columns.flatMap((i) => blocks(calendar.hits, first + i).map((b) => ({ ...b, x: (i + b.column / b.of) / 7, w: 1 / b.of / 7 })));
    const mine = (owner: string) => calendar.hits.filter((h) => h.owner === owner);
    const shared = blocks(calendar.hits.filter((h) => !persons.includes(h.owner)), first).map((b) => ({ ...b, x: b.column / b.of, w: 1 / b.of }));
    return [...shared, ...persons.flatMap((p, i) => blocks(mine(p), first).map((b) => ({ ...b, x: (i + b.column / b.of) / persons.length, w: 1 / b.of / persons.length })))];
  }) as (Block & { x: number; w: number })[];
  const gapDay = $derived(week && calendar.now.day >= first && calendar.now.day < first + 7 ? calendar.now.day : calendar.day);
  const gap = $derived(calendar.free(gapDay));
  let scroll: HTMLElement;
  onMount(() => { scroll.scrollTop = scroll.querySelector('.field')!.clientHeight / 24 * 7.7; });
</script>

<div class={['hours', { week }]} style:--columns={columns.length}>
  <div class="top">
    <span></span>
    {#each columns as i (i)}
      {#if week}<button class={{ today: first + i === calendar.now.day }} onclick={() => { calendar.day = first + i; calendar.view = 'day'; }} aria-label={longDay(first + i)}><small><i class="one">{DAYS[i]![0]}</i><i class="three">{DAYS[i]!.slice(0, 3)}</i></small><b>{parts(first + i).day}</b></button>
      {:else}<div class="person"><Avatar owner={persons[i]!} size={30} /><b>{persons[i]}</b></div>{/if}
    {/each}
  </div>
  {#if rows}
    <div class="whole" style:--rows={rows}><span>All day</span><div>
      {#each whole as r (r.hit.key)}<button class={[`ribbon full ${tone(r.hit.owner)}`, { cut: r.cut, goes: r.goes }]} style:--from={r.from} style:--days={r.to - r.from + 1} style:--row={r.row} onclick={() => open(r.hit)}>{r.hit.title}</button>{/each}
    </div></div>
  {/if}
  <!-- It can be scrolled with the keyboard too. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" bind:this={scroll} tabindex="0" role="region" aria-label={week ? 'Hours of the week' : `Hours of ${longDay(first)}`}>
    <div class="clock" aria-hidden="true">{#each { length: 23 } as _, i (i)}<span style:--at={i + 1}><i class="one">{clock((i + 1) * 60).replace(' ', '').replace('M', '')}</i><i class="three">{clock((i + 1) * 60)}</i></span>{/each}</div>
    <div class="field">
      {#if week && calendar.now.day >= first && calendar.now.day < first + 7}<div class="now-day" style:--x={(calendar.now.day - first) / 7}></div>{/if}
      {#if gap}<button class="gap" style:--x={week ? (gapDay - first) / 7 : 0} style:--w={week ? 1 / 7 : 1} style:--at={gap.start.minute / 60} style:--long={(gap.end.minute - gap.start.minute) / 60} onclick={() => plan(gap)} aria-label="Everyone is free from {clock(gap.start.minute)} to {clock(gap.end.minute)}. Plan something"><Icon name="together" size={week ? 20 : 24} /><b>Everyone is free</b>{#if !week}<u>Plan something</u>{/if}</button>{/if}
      {#each placed as b (b.hit.key)}
        <button class={[`block ${tone(b.hit.owner)}`, { gone: b.hit.cancelled }]} style:--x={b.x} style:--w={b.w} style:--at={b.from / 60} style:--long={(b.to - b.from) / 60} onclick={() => open(b.hit)} aria-label="{b.hit.title}, {b.hit.owner}, {longDay(b.hit.start.day)}, {when(b.hit)}"><b>{b.hit.title}</b><small>{week ? clock(b.from) : when(b.hit)}</small></button>
      {/each}
      {#if week ? calendar.now.day >= first && calendar.now.day < first + 7 : first === calendar.now.day}<div class="now" style:--x={week ? (calendar.now.day - first) / 7 : 0} style:--w={week ? 1 / 7 : 1} style:--at={calendar.now.minute / 60}></div>{/if}
    </div>
  </div>
</div>
