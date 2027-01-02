<script lang="ts">
  import Free from './Free.svelte';
  import Icon from './Icon.svelte';
  import Reaches from './Reach.svelte';
  import Sheet from './Sheet.svelte';
  import { tone, type Calendar, type Reach } from './calendar.svelte.ts';
  import { longDay, near } from './dates.ts';
  import { lastDay, long, often, when, type Gap, type Hit } from './events.ts';
  let { calendar, hit, close, plan, change }: { calendar: Calendar; hit: Hit; close: () => void; plan: (g: Gap) => void; change: () => void } = $props();

  const after = $derived.by(() => { if (long(hit)) return; const g = calendar.free(hit.start.day); return g && g.start.minute === hit.end.minute ? g : undefined; });
  let asking = $state(false);
  function remove(reach: Reach) { asking = false; calendar.remove(hit, reach); close(); }
</script>

<Sheet title={hit.title} {close} back quiet>
  {#snippet action()}<button class="icon pen" aria-label="Change" onclick={change}><Icon name="pen" size={20} /></button>{/snippet}
  <div class="bar {tone(hit.owner)}"></div>
  <h2 class={['big', { gone: hit.cancelled }]}>{hit.title}</h2>
  <p class="quiet">{hit.owner}{hit.cancelled ? ', cancelled' : ''}</p>
  <div class="field-row"><Icon name="clock" size={21} /><span>{near(hit.start.day, calendar.now.day)}, {when(hit)}<small>{longDay(hit.start.day)}{lastDay(hit) > hit.start.day ? ` to ${longDay(lastDay(hit))}` : ''}</small></span></div>
  {#if hit.place}<div class="field-row"><Icon name="pin" size={21} /><span>{hit.place}</span></div>{/if}
  <div class="field-row"><Icon name="repeat" size={21} /><span>{often(hit)}</span></div>
  {#if hit.notes}<div class="field-row notes"><Icon name="notes" size={21} /><span>{hit.notes}</span></div>{/if}
  {#if after}<div class="after"><b>Right after it</b><Free gap={after} {plan} /></div>{/if}
  <button class="delete" onclick={() => (hit.repeats ? (asking = true) : remove('all'))}><Icon name="bin" size={19} />Delete event</button>
  {#if asking}<Reaches {hit} remove choose={remove} close={() => (asking = false)} />{/if}
</Sheet>
