<script lang="ts">
  import Free from './Free.svelte';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import { tone, type Calendar } from './calendar.svelte.ts';
  import { longDay, near } from './dates.ts';
  import { lastDay, long, when, type Gap, type Hit } from './events.ts';
  let { calendar, hit, close, plan }: { calendar: Calendar; hit: Hit; close: () => void; plan: (g: Gap) => void } = $props();

  const after = $derived.by(() => { if (long(hit)) return; const g = calendar.free(hit.start.day); return g && g.start.minute === hit.end.minute ? g : undefined; });
  function remove() { calendar.remove(hit); close(); }
</script>

<Sheet title={hit.title} {close} back quiet>
  <div class="bar {tone(hit.owner)}"></div>
  <h2 class={['big', { gone: hit.cancelled }]}>{hit.title}</h2>
  <p class="quiet">{hit.owner}{hit.cancelled ? ', cancelled' : ''}</p>
  <div class="field-row"><Icon name="clock" size={21} /><span>{near(hit.start.day, calendar.now.day)}, {when(hit)}<small>{longDay(hit.start.day)}{lastDay(hit) > hit.start.day ? ` to ${longDay(lastDay(hit))}` : ''}</small></span></div>
  {#if hit.place}<div class="field-row"><Icon name="pin" size={21} /><span>{hit.place}</span></div>{/if}
  <div class="field-row"><Icon name="repeat" size={21} /><span>{hit.repeats ? 'Repeats' : 'Does not repeat'}</span></div>
  {#if after}<div class="after"><b>Right after it</b><Free gap={after} {plan} /></div>{/if}
  <button class="delete" onclick={remove}><Icon name="bin" size={19} />{hit.repeats ? 'Delete all of them' : 'Delete event'}</button>
</Sheet>
