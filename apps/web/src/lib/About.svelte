<script lang="ts" module>
  export type Look = 'system' | 'light' | 'dark';
  export function readLook(): Look { try { const l = localStorage.getItem('calendar-look'); return l === 'light' || l === 'dark' ? l : 'system'; } catch { return 'system'; } }
  export function useLook(look: Look) {
    document.documentElement.dataset.look = look;
    try { if (look === 'system') localStorage.removeItem('calendar-look'); else localStorage.setItem('calendar-look', look); } catch { /* It lasts until the page is closed. */ }
  }
</script>
<script lang="ts">
  import { asset, resolve } from '$app/paths';
  import Icon from './Icon.svelte';
  import Sheet from './Sheet.svelte';
  import type { Calendar } from './calendar.svelte.ts';
  let { calendar, close }: { calendar: Calendar; close: () => void } = $props();
  let look = $state<Look>(readLook());
</script>

<Sheet title="Settings" {close} back>
  <fieldset class="field-row"><legend class="hide">Look</legend><Icon name="look" size={21} /><span>Look</span><span class="segments">{#each ['system', 'light', 'dark'] as const as l (l)}<label class={{ on: look === l }}><input class="hide" type="radio" name="look" value={l} bind:group={look} onchange={() => useLook(look)} />{l[0]!.toUpperCase() + l.slice(1)}</label>{/each}</span></fieldset>
  <button class="field-row" onclick={() => { calendar.reset(); close(); }}><Icon name="repeat" size={21} /><span>Start the demo again<small>Everything that you changed goes away</small></span><Icon name="right" size={18} /></button>
  <div class="about"><img src={asset('icon-192.png')} width="96" height="96" alt="" /><h2>Calendar</h2><p>Everyone’s plans, one calendar.</p></div>
  <div class="field-row"><Icon name="info" size={21} /><span>This is a demo<small>The household is invented. Nothing is sent or kept: what you add is gone when you close the page. Please don’t enter anything real.</small></span></div>
  <p class="links"><a href="https://github.com/GoreeCloud/Calendar" target="_blank" rel="noreferrer">Source code</a><a href={resolve('/') + 'licenses.txt'} target="_blank">Parts by others</a></p>
</Sheet>
