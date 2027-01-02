<script lang="ts">
  import { tone, type Calendar } from './calendar.svelte.ts';
  import { DAYS, longDay, monthName, parts, short, type Day } from './dates.ts';
  import { long, on, ribbons, type Hit } from './events.ts';
  let { calendar, open }: { calendar: Calendar; open: (h: Hit) => void } = $props();

  const MOST = 3;
  const month = $derived(parts(calendar.day).month);
  const label = (day: Day) => { const n = calendar.hits.filter((h) => on(h, day)).length; return `${longDay(day)}, ${n === 0 ? 'nothing planned' : n === 1 ? '1 plan' : `${n} plans`}${day === calendar.now.day ? ', today' : ''}`; };
  let grid: HTMLElement;
  function move(e: KeyboardEvent) {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]; if (!step) return;
    e.preventDefault(); calendar.day += step; requestAnimationFrame(() => grid.querySelector<HTMLElement>('[aria-current="true"]')?.focus());
  }
</script>

<div class="names" aria-hidden="true">{#each DAYS as d, i (d)}<span class={{ end: i % 6 === 0 }}><i class="one">{d[0]}</i><i class="three">{d.slice(0, 3)}</i></span>{/each}</div>
<div class="grid" bind:this={grid} role="group" aria-label="{monthName(calendar.day)} {parts(calendar.day).year}">
  {#each calendar.weeks as week (week)}
    {const row = $derived(ribbons(calendar.hits, week))}
    <div class="week">
      {#each [0, 1, 2, 3, 4, 5, 6] as i (i)}
        {const day = $derived(week + i)} {const p = $derived(parts(day))} {const over = $derived(row.filter((r) => r.row >= MOST && r.from <= i && r.to >= i).length)}
        <button class={['cell', { out: p.month !== month, end: i % 6 === 0, today: day === calendar.now.day, chosen: day === calendar.day }]} tabindex={day === calendar.day ? 0 : -1} aria-current={day === calendar.day} aria-label={label(day)} onclick={() => (calendar.day = day)} onkeydown={move}>
          <b><i class="first">{p.day === 1 ? monthName(day).slice(0, 3) : ''}</i>{p.day}</b>{#if over}<small>+{over}</small>{/if}
        </button>
      {/each}
      {#each row.filter((r) => r.row < MOST) as r (r.hit.key)}
        <button class={[`ribbon ${tone(r.hit.owner)}`, { full: long(r.hit), cut: r.cut, goes: r.goes, gone: r.hit.cancelled }]} style:--from={r.from} style:--days={r.to - r.from + 1} style:--row={r.row} onclick={() => open(r.hit)} aria-label="{r.hit.title}, {r.hit.owner}, {longDay(r.hit.start.day)}">
          {#if !long(r.hit)}<em>{short(r.hit.start.minute)}</em>{/if}{r.hit.title}
        </button>
      {/each}
    </div>
  {/each}
</div>
