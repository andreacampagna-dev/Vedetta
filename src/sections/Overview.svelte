<script lang="ts">
  // Panoramica: the verdict with the horizon (the focal point of the app),
  // then what to fix first, Windows and how the number of problems moves
  import SectionHeader from '../components/SectionHeader.svelte'
  import TodoCard from '../components/TodoCard.svelte'
  import TrendTile from '../components/TrendTile.svelte'
  import Verdict from '../components/Verdict.svelte'
  import WindowsCard from '../components/WindowsCard.svelte'
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import type { Assessment } from '../lib/types.ts'

  let {
    app,
    onupdate,
    onupdateall
  }: { app: VedettaApp; onupdate: (item: Assessment) => void; onupdateall: () => void } = $props()

  const done = $derived(app.phase === 'done' && app.items.length > 0)
</script>

<SectionHeader title="Panoramica">
  {#snippet actions()}
    {#if done}
      <button type="button" class="button" onclick={() => app.exportPdf()}>Salva il rapporto in PDF</button>
    {/if}
  {/snippet}
</SectionHeader>

<Verdict {app} />

{#if done}
  <div class="cards">
    <TodoCard {app} {onupdate} {onupdateall} />
    <div class="side">
      <WindowsCard {app} />
      <TrendTile {app} />
    </div>
  </div>
{/if}

<style>
  .cards {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr);
    gap: 20px;
    align-items: start;
  }

  .side {
    display: grid;
    gap: 20px;
  }

  /* A full HD window and wider: the three cards on one row */
  @media (min-width: 1560px) {
    .cards {
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr);
    }

    .side {
      display: contents;
    }
  }

  @media (max-width: 1099px) {
    .cards {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
