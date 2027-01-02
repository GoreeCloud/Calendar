<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import type { Calendar, Draft } from './calendar.svelte.ts';
  import { clock, dateInput, longDay, near, readDate, readTime, timeInput } from './dates.ts';
  import { long, when } from './events.ts';
  import { people } from './household.ts';
  let { calendar, start, close }: { calendar: Calendar; start: Draft; close: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let draft = $state({ ...start }), why = $state(''), choosing = $state(false);
  const who = [...people.filter((p) => p.who === 'all'), ...people.filter((p) => p.who === 'person')];
  const wrong = $derived(draft.to <= draft.from ? 'The end has to be after the start.' : '');
  const clash = $derived(calendar.clash(draft));
  const sure = $derived(!calendar.problems.length);
  function from(text: string) { const t = readTime(text); if (t === undefined) return; const long = Math.max(draft.to - draft.from, 15); draft.from = t; draft.to = Math.min(t + long, 1439); }
  function save(e: SubmitEvent) {
    e.preventDefault(); why = '';
    if (!draft.title.trim()) { why = 'Give it a name first.'; return; }
    if (wrong) return;
    try { calendar.add($state.snapshot(draft)); close(); } catch (error) { why = error instanceof Error ? `This can’t be saved: ${error.message}.` : 'This can’t be saved.'; }
  }
</script>

<Sheet title="New event" {close}>
  {#snippet action()}<button class="save" form="new-event">Save</button>{/snippet}
  <form id="new-event" onsubmit={save} novalidate>
    <!-- Somebody who opened this wants to write. -->
    <!-- svelte-ignore a11y_autofocus -->
    <input class="title" aria-label="Name" placeholder="What is it?" maxlength="200" autocomplete="off" autofocus bind:value={draft.title} aria-describedby="new-why" oninput={() => (why = '')} />
    <p id="new-why" class="why" aria-live="polite">{why}</p>
    <fieldset><legend class="hide">Who</legend>{#each who as p (p.id)}<label class={{ on: draft.owner === p.id }}><input class="hide" type="radio" name="owner" value={p.id} bind:group={draft.owner} /><Avatar owner={p.id} size={40} /><small>{p.id}</small></label>{/each}</fieldset>
    <div class="told" aria-live="polite">
      {#if wrong}<div class="note bad"><Icon name="warn" /><span>{wrong}</span></div>
      {:else if clash.length}<div class="note bad"><Icon name="warn" /><span>{clash[0]!.owner === 'Everyone' ? 'You all have' : `${clash[0]!.owner} has`} {clash[0]!.title} then<small>{when(clash[0]!)}{clash.length > 1 ? `, and ${clash.length - 1} more` : ''}</small></span></div>
      {:else if !sure}<div class="note bad"><Icon name="warn" /><span>It is not known if this time is free<small>A calendar can’t be read completely</small></span></div>
      {:else}<div class="free plain"><Icon name="ok" /><span>{draft.owner === 'Everyone' ? 'Everyone is' : `${draft.owner} is`} free then<small>{longDay(draft.day)}, {clock(draft.from)} to {clock(draft.to)}</small></span></div>{/if}
    </div>
    <button type="button" class={['field-row', { open: choosing }]} aria-expanded={choosing} onclick={() => (choosing = !choosing)}><Icon name="clock" size={21} /><span>{near(draft.day, calendar.now.day)}, {clock(draft.from)} to {clock(draft.to)}<small>{longDay(draft.day)}</small></span><Icon name="right" size={18} /></button>
    {#if choosing}<div class="choose">
      <input type="date" aria-label="Day" required value={dateInput(draft.day)} onchange={(e) => { draft.day = readDate(e.currentTarget.value) ?? draft.day; }} />
      <input type="time" aria-label="Start" required value={timeInput(draft.from)} onchange={(e) => from(e.currentTarget.value)} /> to <input type="time" aria-label="End" required value={timeInput(draft.to)} onchange={(e) => { draft.to = readTime(e.currentTarget.value) ?? draft.to; }} />
    </div>{/if}
    <label class="field-row"><Icon name="pin" size={21} /><span class="hide">Place</span><input class="wide" placeholder="Add a place" maxlength="200" autocomplete="off" bind:value={draft.place} /></label>
  </form>
</Sheet>
