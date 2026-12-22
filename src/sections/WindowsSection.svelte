<script lang="ts">
  // Windows: the updates it installed and failed, next to its own card
  // (level, build, support, vulnerabilities), as the programs have theirs
  import Detail from '../components/Detail.svelte'
  import PatchHistory from '../components/PatchHistory.svelte'
  import SectionHeader from '../components/SectionHeader.svelte'
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import type { Assessment } from '../lib/types.ts'

  let {
    app,
    wide,
    onupdate,
    onaccept
  }: { app: VedettaApp; wide: boolean; onupdate: (item: Assessment) => void; onaccept: (item: Assessment) => void } = $props()

  const os = $derived(app.osItem)
</script>

<SectionHeader title="Windows" sub={os?.name ?? ''}>
  {#snippet actions()}
    <button type="button" class="button" onclick={() => app.open('ms-settings:windowsupdate')}>Apri Windows Update</button>
  {/snippet}
</SectionHeader>

{#if !app.report && app.phase !== 'running'}
  <div class="empty card">
    <p>Build, vulnerabilità e cronologia degli aggiornamenti arrivano con il primo controllo del PC.</p>
    <button type="button" class="button primary" onclick={() => app.check()}>Controlla il PC</button>
  </div>
{:else}
  <div class={['columns', { wide }]}>
    <PatchHistory {app} />
    {#if os}
      <aside class="side card" aria-label="Stato di Windows">
        <Detail {app} item={os} {onupdate} {onaccept} windowsButton={false} />
      </aside>
    {/if}
  </div>
{/if}

<style>
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }

  .columns.wide {
    /* The card beside the list grows with the window, from 400 pixels to a third of it */
    grid-template-columns: minmax(0, 1fr) minmax(400px, 36%);
  }

  .empty {
    justify-items: start;
  }
</style>
