<script lang="ts" module>
  const drawings = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.500 4.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M14.500 6l-6 6 6 6"/>', right: '<path d="M9.500 6l6 6-6 6"/>',
    month: '<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4"/>', week: '<path d="M5 5v14M12 5v14M19 5v14"/>',
    day: '<rect x="5" y="4" width="14" height="6" rx="2.500"/><rect x="5" y="14" width="14" height="6" rx="2.500"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>',
    together: '<circle cx="9" cy="12" r="5.500"/><circle cx="15" cy="12" r="5.500"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', repeat: '<path d="M5 11V9a3 3 0 013-3h10M15 3l3 3-3 3M19 13v2a3 3 0 01-3 3H6M9 21l-3-3 3-3"/>',
    pen: '<path d="M5 19l1-4L16.500 4.500a2.100 2.100 0 013 3L9 18z"/>', notes: '<path d="M5 7h14M5 12h14M5 17h8"/>',
    pin: '<path d="M12 21s6.500-5.800 6.500-11a6.500 6.500 0 10-13 0c0 5.200 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>', bin: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',
    look: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 010 17z" fill="currentColor"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 4.500l8.500 15h-17zM12 10v4M12 16.800h.01"/>', settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', cloud: '<path d="M7 18a4 4 0 01-.500-7.970A5.500 5.500 0 0117 9.500 4.250 4.250 0 0117 18M4 4l16 16"/>'
  } as const;
  export type Name = keyof typeof drawings;
</script>
<script lang="ts">
  let { name, size = 20 }: { name: Name; size?: number } = $props();
</script>

<!-- The drawings are the fixed ones above, so nothing from outside gets in here. -->
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html drawings[name]}</svg>
