<script lang="ts">
  // "Controlla di nuovo", always at hand once the first check is done (the
  // first one starts from the big button of the Panoramica)
  import type { VedettaApp } from '../lib/app.svelte.ts'

  let { app, compact = false }: { app: VedettaApp; compact?: boolean } = $props()

  const running = $derived(app.phase === 'running')
  const busy = $derived(running || app.upgrading !== null || app.batch !== null)
</script>

{#if app.phase !== 'idle'}
  <button type="button" class={['button', 'primary', { compact }]} disabled={busy} onclick={() => app.check()}>
    {running ? 'Controllo in corso…' : 'Controlla di nuovo'}
  </button>
{/if}

<style>
  .compact {
    padding: 8px 12px;
  }
</style>
