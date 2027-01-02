<script lang="ts">
  import { pushState } from '$app/navigation';
  import { asset } from '$app/paths';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import About, { readLook, useLook } from '#lib/About.svelte';
  import Agenda from '#lib/Agenda.svelte';
  import Avatar from '#lib/Avatar.svelte';
  import Details from '#lib/Details.svelte';
  import Hours from '#lib/Hours.svelte';
  import Icon from '#lib/Icon.svelte';
  import List from '#lib/List.svelte';
  import Month from '#lib/Month.svelte';
  import NewEvent from '#lib/NewEvent.svelte';
  import Search from '#lib/Search.svelte';
  import { Calendar, empty, tone, type Draft, type View } from '#lib/calendar.svelte.ts';
  import { DAYS, dateInput, dayName, monthName, otherMonth, parts, readDate, weekOf, weeksOf } from '#lib/dates.ts';
  import { lastDay, type Gap, type Hit } from '#lib/events.ts';
  import { ME, people } from '#lib/household.ts';

  const calendar = new Calendar(), views: [View, string][] = [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['list', 'List']];
  let hit = $state.raw<Hit>(), draft = $state.raw<Draft>();
  // What is open belongs to the history, so that the back button of the phone closes it.
  const sheet = $derived((page.state as { sheet?: string }).sheet);
  const show = (name: string) => pushState('', { sheet: name });
  // One step back and no more, also when a browser asks twice: the next step would leave the page.
  let closing = false;
  const close = (steps = 1) => { if (!closing && sheet) { closing = true; history.go(-steps); } };
  $effect(() => { void sheet; closing = false; });
  const open = (h: Hit) => { hit = h; show('event'); };
  const blank = (day: number, from: number, to: number): Draft => ({ owner: 'Everyone', title: '', place: '', notes: '', whole: false, start: { day, minute: from }, end: { day: day + Math.floor(to / 1440), minute: to % 1440 }, rule: '' });
  const plan = (g: Gap) => { const from = Math.ceil(g.start.minute / 15) * 15; draft = blank(g.start.day, from, Math.min(from + 90, g.end.minute)); show('new'); };
  function create() {
    // It starts where everyone is free, and otherwise at the next whole hour.
    const free = calendar.free(calendar.day)?.start.minute, next = calendar.day === calendar.now.day ? Math.min(Math.ceil((calendar.now.minute + 1) / 60) * 60, 22 * 60) : 10 * 60;
    const from = free === undefined ? next : Math.ceil(free / 15) * 15; draft = blank(calendar.day, from, from + 60); show('new');
  }
  function change(h: Hit) {
    draft = { owner: h.owner, title: h.title, place: h.place, notes: h.notes, whole: h.wholeDay, start: h.wholeDay ? { day: h.start.day, minute: 9 * 60 } : h.start, end: h.wholeDay ? { day: lastDay(h), minute: 10 * 60 } : h.end, rule: h.rule, was: h }; show('change');
  }

  onMount(() => {
    useLook(readLook()); void calendar.open();
    const tick = () => calendar.tick(), timer = setInterval(tick, 15_000); document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  });

  const p = $derived(parts(calendar.day)), monday = $derived(weekOf(calendar.day));
  const title = $derived(calendar.view === 'day' ? dayName(calendar.day) : calendar.view === 'list' ? 'Coming up' : monthName(calendar.day));
  const more = $derived.by(() => {
    if (calendar.view === 'month') return String(p.year);
    if (calendar.view === 'day') return String(p.day);
    if (calendar.view === 'list') return '';
    const a = parts(monday), b = parts(monday + 6); return `${a.day} to ${b.day}`;
  });
  const step = (n: number) => { calendar.day = calendar.view === 'month' ? otherMonth(calendar.day, n) : calendar.day + n * (calendar.view === 'week' ? 7 : 1); };
  let picker = $state<HTMLInputElement>();
  // The phone's own way to choose a day. Where a browser has none, the arrows are still there.
  const jump = () => { try { picker?.showPicker(); } catch { /* See above. */ } };
  // Back to today with a second press on the view that is open.
  const choose = (id: View) => { if (calendar.view === id) calendar.day = calendar.now.day; calendar.view = id; };
  let from: { x: number; y: number } | undefined;
  const down = (e: TouchEvent) => { const t = e.touches[0]; from = t && e.touches.length === 1 && !(e.target as Element).closest('.who') ? { x: t.clientX, y: t.clientY } : undefined; };
  const up = (e: TouchEvent) => { const t = e.changedTouches[0]; if (!from || !t || !steps) return; const x = t.clientX - from.x, y = t.clientY - from.y; from = undefined; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) step(x < 0 ? 1 : -1); };
  let told = $state(false);
  const small = $derived(weeksOf(p.year, p.month)), steps = $derived(calendar.view !== 'list');
  const toggle = (id: string) => { calendar.hidden = calendar.hidden.includes(id) ? calendar.hidden.filter((h) => h !== id) : [...calendar.hidden, id]; };
</script>

<svelte:head><title>{calendar.ready ? `${title} ${more} · Calendar` : 'Calendar'}</title></svelte:head>

{#snippet arrows(name: string)}<button class="icon" aria-label="Earlier{name}" onclick={() => step(-1)}><Icon name="left" size={18} /></button>{/snippet}
{#snippet choices()}{#each views as [id, name] (id)}<button aria-current={calendar.view === id ? 'page' : undefined} onclick={() => choose(id)}><Icon name={id} size={21} />{name}</button>{/each}{/snippet}

{#if calendar.broken}
  <main class="alone"><Icon name="warn" size={40} /><h1>Calendar can’t start</h1><p>Its engine did not load. Your browser may be too old, or the connection broke off.</p><button class="main" onclick={() => location.reload()}>Try again</button></main>
{:else}
  <div class={['app', { month: calendar.view === 'month' }]} aria-busy={!calendar.ready}>
    <aside>
      <div class="logo"><img src={asset('icon-192.png')} width="36" height="36" alt="" /><b>Calendar</b><span class="demo">Demo</span></div>
      <button class="main" onclick={() => create()} disabled={!calendar.ready}><Icon name="plus" />New event</button>
      <div class="mini"><div><b>{monthName(calendar.day)}</b>{@render arrows(' month')}<button class="icon" aria-label="Later month" onclick={() => (calendar.day = otherMonth(calendar.day, 1))}><Icon name="right" size={16} /></button></div>
        <div class="days" aria-hidden="true">{#each DAYS as d (d)}<small>{d[0]}</small>{/each}</div>
        <div class="days">{#each small as w (w)}{#each [0, 1, 2, 3, 4, 5, 6] as i (i)}{const d = $derived(w + i)}<button class={{ out: parts(d).month !== p.month, today: d === calendar.now.day, chosen: d === calendar.day }} aria-label="{dayName(d)}, {monthName(d)} {parts(d).day}" onclick={() => (calendar.day = d)}>{parts(d).day}</button>{/each}{/each}</div>
      </div>
      {#each [['People', ['person', 'all']], ['Calendars', ['calendar']]] as const as [name, kinds] (name)}
        <fieldset class="owners"><legend>{name}</legend>{#each people.filter((x) => (kinds as readonly string[]).includes(x.who)) as x (x.id)}<label>{#if x.who === 'calendar'}<i class="dot {tone(x.id)}"></i>{:else}<Avatar owner={x.id} />{/if}<span>{x.id}</span><input class="hide" type="checkbox" checked={!calendar.hidden.includes(x.id)} onchange={() => toggle(x.id)} /><i class="tick {tone(x.id)}"><Icon name="ok" size={13} /></i></label>{/each}</fieldset>
      {/each}
      <button class="foot" onclick={() => show('about')}><Avatar owner={ME} size={34} /><span>{ME}<small>Demo, nothing is kept</small></span><Icon name="settings" /></button>
    </aside>

    <main ontouchstart={down} ontouchend={up}>
      <header class="head">
        <h1 class={{ long: title.length + more.length > 14 && title.length > 7 }}><button onclick={jump} disabled={calendar.view === 'list'} title={steps ? 'Go to a day' : undefined}>{#if calendar.ready}{title} <span>{#if calendar.view === 'day'}<i class="three">{`${monthName(calendar.day)} `}</i>{/if}{more}</span>{/if}</button></h1>
        <input class="jump" type="date" tabindex="-1" aria-hidden="true" bind:this={picker} value={dateInput(calendar.day)} onchange={(e) => { calendar.day = readDate(e.currentTarget.value) ?? calendar.day; }} />
        {#if steps}<div class="steps">{@render arrows('')}<button class="to-today" onclick={() => (calendar.day = calendar.now.day)}>Today</button><button class="icon" aria-label="Later" onclick={() => step(1)}><Icon name="right" size={18} /></button></div>{/if}
        <span class="demo">Demo</span><i class="space"></i>
        <nav class="tabs" aria-label="Views">{@render choices()}</nav>
        <button class="icon find-it" aria-label="Search" onclick={() => { calendar.find = empty(); show('search'); }}><Icon name="search" size={22} /><span>Search</span></button>
        <button class="icon me" aria-label="Settings" onclick={() => show('about')}><Avatar owner={ME} size={34} /></button>
      </header>
      {#if calendar.problems.length}<div class="note bad" role="status"><Icon name="warn" /><span>{calendar.problems[0]!.owner}’s calendar can’t be read<small>It may show too little, so free time is hidden{told ? `. Its reason: ${calendar.problems[0]!.why}` : ''}</small></span><button aria-expanded={told} onclick={() => (told = !told)}>{told ? 'Hide' : 'See why'}</button></div>{/if}
      {#if calendar.view !== 'day'}<div class="who" role="group" aria-label="Whose plans">{#each [...people.filter((x) => x.who === 'all'), ...people.filter((x) => x.who === 'person')] as x (x.id)}<button aria-pressed={calendar.who === x.id} onclick={() => (calendar.who = x.id)}><Avatar owner={x.id} size={24} />{x.id}</button>{/each}</div>{/if}
      {#if calendar.ready}
        {#if calendar.view === 'month'}<Month {calendar} {open} /><section class="under"><Agenda {calendar} day={calendar.day} {open} {plan} past={false} /></section>
        {:else if calendar.view === 'list'}<List {calendar} {open} create={() => create()} />
        {:else}{#key calendar.view}<Hours {calendar} {open} {plan} week={calendar.view === 'week'} />{/key}{/if}
      {/if}
    </main>
    {#if calendar.ready && calendar.view === 'month'}<section class="side" aria-label="The chosen day"><Agenda {calendar} day={calendar.day} {open} {plan} /><hr /><Agenda {calendar} day={calendar.day + 1} {open} {plan} /></section>{/if}
    <div class="dock"><nav aria-label="Views">{@render choices()}</nav><button class="add" aria-label="New event" disabled={!calendar.ready} onclick={() => create()}><Icon name="plus" size={26} /></button></div>
  </div>
  {#if sheet === 'about'}<About {calendar} {close} />{:else if sheet === 'search'}<Search {calendar} {close} {open} />{:else if sheet === 'event' && hit}{#key hit.key}<Details {calendar} {hit} {close} {plan} change={() => change(hit!)} />{/key}{:else if (sheet === 'new' || sheet === 'change') && draft}<NewEvent {calendar} start={draft} {close} done={() => close(sheet === 'change' ? 2 : 1)} />{/if}
  {#if calendar.undo}<div class="undo" role="status"><span>{calendar.undo.text}</span><button onclick={() => calendar.undo?.back()}>Undo</button></div>{/if}
{/if}
