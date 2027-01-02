<script lang="ts">
  import Icon from './Icon.svelte';
  import Row from './Row.svelte';
  import type { Calendar } from './calendar.svelte.ts';
  import { dayName, longDay, monthName, near, parts, type Day } from './dates.ts';
  import type { Hit } from './events.ts';
  let { calendar, open, create }: { calendar: Calendar; open: (h: Hit) => void; create: () => void } = $props();

  const days = $derived.by(() => {
    const out = new Map<Day, Hit[]>();
    for (const h of calendar.coming) { const d = Math.max(h.start.day, calendar.now.day); out.set(d, [...(out.get(d) ?? []), h]); }
    return [...out].sort((a, b) => a[0] - b[0]);
  });
</script>

<div class="list">
  {#each days as [day, hits] (day)}
    {const name = $derived(near(day, calendar.now.day))}
    <h2 class="heading"><b>{name}</b> <span>{name === dayName(day) ? `${monthName(day)} ${parts(day).day}` : longDay(day)}</span></h2>
    {#each hits as hit (hit.key)}<Row {hit} {open} {day} />{/each}
  {:else}
    <div class="empty">
      <svg width="190" height="150" viewBox="0 0 190 150" aria-hidden="true"><g transform="rotate(-13 95 90)"><rect x="34" y="36" width="96" height="96" rx="25" fill="#22D3B6" /></g><g transform="rotate(12 95 90)"><rect x="60" y="34" width="96" height="96" rx="25" fill="#FF9A45" /></g><rect x="46" y="40" width="98" height="98" rx="25" fill="var(--primary)" /><rect x="69" y="28" width="9" height="24" rx="4.500" fill="var(--page)" /><rect x="112" y="28" width="9" height="24" rx="4.500" fill="var(--page)" /><path d="M76 92c5 9 33 9 38 0" stroke="var(--page)" stroke-width="6" stroke-linecap="round" fill="none" /></svg>
      <h2>Nothing planned</h2><p>The next two months are free.</p>
      <button class="main" onclick={create}><Icon name="plus" size={19} />Plan something</button>
    </div>
  {/each}
</div>
