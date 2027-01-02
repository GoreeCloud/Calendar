<script lang="ts">
  import '@fontsource-variable/inter/wght.css';
  import '../app.css';
  import { dev } from '$app/env';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';

  let { children } = $props();
  onMount(() => { if (!dev && 'serviceWorker' in navigator) void navigator.serviceWorker.register(resolve('/') + 'service-worker.js', { updateViaCache: 'none' }); });
</script>

{@render children()}
