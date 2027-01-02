<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import Reaches from './Reach.svelte';
  import Sheet from './Sheet.svelte';
  import { moment, type Calendar, type Draft, type Reach } from './calendar.svelte.ts';
  import { clock, dateInput, longDay, near, readDate, readTime, timeInput } from './dates.ts';
  import { often, REPEATS, when } from './events.ts';
  import { people } from './household.ts';
  let { calendar, start, close, done }: { calendar: Calendar; start: Draft; close: () => void; done: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let draft = $state({ ...start, start: { ...start.start }, end: { ...start.end } }), why = $state(''), choosing = $state(false), asking = $state(false);
  const was = $derived(start.was);
  const who = $derived([...people.filter((p) => p.who === 'all'), ...people.filter((p) => p.who === 'person'), ...people.filter((p) => p.who === 'calendar' && p.id === was?.owner)]);
  const wrong = $derived(calendar.wrong(draft)), clash = $derived(calendar.clash(draft)), sure = $derived(!calendar.problems.length);
  const days = $derived(draft.end.day - draft.start.day + 1);
  const time = $derived(draft.whole ? (days > 1 ? `${days} days` : 'All day') : days > 1 ? `${clock(draft.start.minute)} to ${near(draft.end.day, calendar.now.day)}, ${clock(draft.end.minute)}` : `${clock(draft.start.minute)} to ${clock(draft.end.minute)}`);
  // The end moves along with the start.
  function begin(w: { day?: number | undefined; minute?: number | undefined }) {
    const long = moment(draft.end) - moment(draft.start), day = w.day ?? draft.start.day, minute = w.minute ?? draft.start.minute, end = day * 1440 + minute + Math.max(long, draft.whole ? 0 : 15);
    draft.start = { day, minute }; draft.end = { day: Math.floor(end / 1440), minute: end % 1440 };
  }
  const shown = $derived.by(() => JSON.stringify({ ...draft, was: undefined }));
  // svelte-ignore state_referenced_locally
  const first = shown;
  function save(e?: SubmitEvent) {
    e?.preventDefault(); why = '';
    if (!draft.title.trim()) { why = 'Give it a name first.'; return; }
    if (wrong) return;
    if (was && shown === first) { done(); return; }
    if (was?.repeats) asking = true; else send('all');
  }
  function send(reach: Reach) {
    asking = false;
    try { calendar.save($state.snapshot(draft), reach); done(); } catch (error) { const said = error instanceof Error ? error.message : ''; why = said ? `This can’t be saved: ${said}.` : 'This can’t be saved.'; }
  }
</script>

<Sheet title={was ? 'Change event' : 'New event'} {close}>
  {#snippet action()}<button class="save" form="new-event">Save</button>{/snippet}
  <form id="new-event" onsubmit={save} novalidate>
    <!-- Somebody who opened this to make an event wants to write. -->
    <!-- svelte-ignore a11y_autofocus -->
    <input class="title" aria-label="Name" placeholder="What is it?" maxlength="200" autocomplete="off" autofocus={!was} bind:value={draft.title} aria-describedby="new-why" oninput={() => (why = '')} />
    <p id="new-why" class="why" aria-live="polite">{why}</p>
    <fieldset><legend class="hide">Who</legend>{#each who as p (p.id)}<label class={{ on: draft.owner === p.id }}><input class="hide" type="radio" name="owner" value={p.id} bind:group={draft.owner} /><Avatar owner={p.id} size={40} /><small>{p.id}</small></label>{/each}</fieldset>
    <div class="told" aria-live="polite">
      {#if wrong}<div class="note bad"><Icon name="warn" /><span>The end has to be after the start.</span></div>
      {:else if clash.length}<div class="note bad"><Icon name="warn" /><span>{clash[0]!.owner === 'Everyone' ? 'You all have' : `${clash[0]!.owner} has`} {clash[0]!.title} then<small>{when(clash[0]!)}{clash.length > 1 ? `, and ${clash.length - 1} more` : ''}</small></span></div>
      {:else if !sure}<div class="note bad"><Icon name="warn" /><span>It is not known if this time is free<small>A calendar can’t be read completely</small></span></div>
      {:else}<div class="free plain"><Icon name="ok" /><span>{draft.owner === 'Everyone' ? 'Everyone is' : `${draft.owner} is`} free then<small>{longDay(draft.start.day)}, {time}</small></span></div>{/if}
    </div>
    <button type="button" class={['field-row', { open: choosing }]} aria-expanded={choosing} onclick={() => (choosing = !choosing)}><Icon name="clock" size={21} /><span>{near(draft.start.day, calendar.now.day)}, {time}<small>{longDay(draft.start.day)}{days > 1 ? ` to ${longDay(draft.end.day)}` : ''}</small></span><Icon name="right" size={18} /></button>
    {#if choosing}<div class="choose">
      {#if !was?.repeats}<label class="all-day"><input type="checkbox" bind:checked={draft.whole} />All day</label>{/if}
      <span><small>Starts</small><input type="date" aria-label="First day" required value={dateInput(draft.start.day)} onchange={(e) => begin({ day: readDate(e.currentTarget.value) })} />{#if !draft.whole}<input type="time" aria-label="Start" required value={timeInput(draft.start.minute)} onchange={(e) => begin({ minute: readTime(e.currentTarget.value) })} />{/if}</span>
      <span><small>Ends</small><input type="date" aria-label="Last day" required value={dateInput(draft.end.day)} onchange={(e) => { draft.end.day = readDate(e.currentTarget.value) ?? draft.end.day; }} />{#if !draft.whole}<input type="time" aria-label="End" required value={timeInput(draft.end.minute)} onchange={(e) => { draft.end.minute = readTime(e.currentTarget.value) ?? draft.end.minute; }} />{/if}</span>
    </div>{/if}
    {#if was}<div class="field-row"><Icon name="repeat" size={21} /><span>{often(was)}</span></div>
    {:else}<label class="field-row pick"><Icon name="repeat" size={21} /><span class="hide">Repeats</span><select bind:value={draft.rule}>{#each REPEATS as [rule, name] (rule)}<option value={rule}>{name}</option>{/each}</select><Icon name="right" size={18} /></label>{/if}
    <label class="field-row"><Icon name="pin" size={21} /><span class="hide">Place</span><input class="wide" placeholder="Add a place" maxlength="200" autocomplete="off" bind:value={draft.place} /></label>
    <label class="field-row"><Icon name="notes" size={21} /><span class="hide">Note</span><textarea class="wide" placeholder="Add a note" maxlength="2000" rows="1" bind:value={draft.notes}></textarea></label>
  </form>
  {#if asking && was}<Reaches hit={was} remove={false} choose={send} close={() => (asking = false)} />{/if}
</Sheet>
