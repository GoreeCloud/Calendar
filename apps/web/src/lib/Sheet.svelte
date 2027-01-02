<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  // The whole screen on a phone, and a window in the middle on a computer. The browser keeps the focus inside.
  let { title, close, back = false, bare = false, quiet = false, action, children }: { title: string; close: () => void; back?: boolean; bare?: boolean; quiet?: boolean; action?: Snippet; children: Snippet } = $props();
  let dialog: HTMLDialogElement;
  // Where the person was, they are again when it closes.
  onMount(() => { const before = document.activeElement; dialog.showModal(); return () => { dialog.close(); if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); }; });
</script>

<dialog bind:this={dialog} aria-label={title} oncancel={(e) => { e.preventDefault(); close(); }} onclick={(e) => { if (e.target === dialog) close(); }}>
  <div class="sheet">
    {#if !bare}<header><button class="icon" onclick={close} aria-label={back ? 'Back' : 'Close'}><Icon name={back ? 'left' : 'close'} size={back ? 24 : 22} /></button><b>{quiet ? '' : title} <i class="demo">Demo</i></b><span class="action">{@render action?.()}</span></header>{/if}
    <div class="body">{@render children()}</div>
  </div>
</dialog>
