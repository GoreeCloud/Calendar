<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Row from './Row.svelte';
  import Sheet from './Sheet.svelte';
  import type { Calendar } from './calendar.svelte.ts';
  import { parts } from './dates.ts';
  import type { Hit } from './events.ts';
  import { people } from './household.ts';
  let { calendar, close, open }: { calendar: Calendar; close: () => void; open: (h: Hit) => void } = $props();

  const find = $derived(calendar.find);
  let field: HTMLInputElement;
  const plain = (t: string) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const all = $derived(calendar.all(calendar.now.day - 180, calendar.now.day + 366)), now = $derived(parts(calendar.now.day));
  const words = $derived(plain(find.text).split(/\s+/).filter(Boolean));
  const found = $derived(!words.length ? [] : all.filter((h) => {
    const t = plain(`${h.title} ${h.place} ${h.owner}`), p = parts(h.start.day);
    return words.every((w) => t.includes(w)) && (!find.ahead || h.end.day >= calendar.now.day) && (!find.month || (p.month === now.month && p.year === now.year)) && (!find.place || h.place) && (!find.who || h.owner === find.who);
  }));
  function clear() { if (find.text) { find.text = ''; field.focus(); } else close(); }
</script>

<Sheet title="Search" {close} bare>
  <!-- Somebody who opened this wants to write. -->
  <!-- svelte-ignore a11y_autofocus -->
  <label class="find"><Icon name="search" size={21} /><span class="hide">Search for</span><input bind:this={field} type="text" role="searchbox" inputmode="search" enterkeyhint="search" placeholder="A name, a place or a person" autocomplete="off" spellcheck="false" autofocus bind:value={find.text} oninput={() => (find.most = 8)} /><button class="icon" onclick={clear} aria-label={find.text ? 'Clear' : 'Close'}><Icon name="close" size={18} /></button></label>
  <div class="found-list">
    {#if words.length}
      <h2 class="heading" aria-live="polite"><b>{found.length || 'Nothing'} found</b> <span>in all calendars</span></h2>
      {#each found.slice(0, find.most) as hit (hit.key)}<Row {hit} {open} dated today={calendar.now.day} word={find.text.trim()} />{/each}
      {#if found.length > find.most}<button class="more" onclick={() => (find.most += 30)}>Show more</button>{/if}
    {/if}
  </div>
  <h2 class="heading"><b>Narrow it down</b><i class="demo">Demo</i></h2>
  <div class="chips" role="group" aria-label="Narrow it down">
    {#each people.filter((p) => p.who === 'person') as p (p.id)}<button aria-pressed={find.who === p.id} onclick={() => (find.who = find.who === p.id ? '' : p.id)}><Avatar owner={p.id} size={22} />{p.id}</button>{/each}
    <button aria-pressed={find.month} onclick={() => (find.month = !find.month)}>This month</button><button aria-pressed={find.ahead} onclick={() => (find.ahead = !find.ahead)}>Only ahead</button><button aria-pressed={find.place} onclick={() => (find.place = !find.place)}>With a place</button>
  </div>
</Sheet>
