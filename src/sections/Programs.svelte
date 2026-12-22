<script lang="ts">
  // Programmi: the whole list with its filters, and the details of the chosen
  // program on the side (in a dialog when the window is narrow)
  import Detail from '../components/Detail.svelte'
  import Dialog from '../components/Dialog.svelte'
  import ProgramList from '../components/ProgramList.svelte'
  import SectionHeader from '../components/SectionHeader.svelte'
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { plural } from '../lib/format.ts'
  import { sectionHref, type ListFilter } from '../lib/router.svelte.ts'
  import { isProblem } from '../lib/timeline.ts'
  import type { Assessment } from '../lib/types.ts'

  let {
    app,
    filter,
    wide,
    onupdate,
    onaccept,
    onupdateall
  }: {
    app: VedettaApp
    filter: ListFilter
    wide: boolean
    onupdate: (item: Assessment) => void
    onaccept: (item: Assessment) => void
    onupdateall: () => void
  } = $props()

  let detailOpen = $state(false)

  const ready = $derived((app.phase === 'done' || app.phase === 'running') && app.items.length > 0)
  const programs = $derived(app.items.filter(item => item.kind === 'program').length)
  const toFix = $derived(app.openItems.filter(item => isProblem(item.level)).length)
  const updatable = $derived(app.openItems.filter(item => item.update?.wingetId))
  const busy = $derived(app.upgrading !== null || app.batch !== null || app.phase === 'running')

  function select(item: Assessment) {
    app.selectedKey = item.key
    if (!wide) detailOpen = true
  }

  // A program chosen in the Panoramica: shown here, in view
  $effect(() => {
    const key = app.revealKey
    if (!key || !ready) return
    app.revealKey = null
    if (!wide) detailOpen = true
    requestAnimationFrame(() => document.querySelector(`button.row[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center' }))
  })
</script>

<SectionHeader
  title="Programmi"
  sub={ready ? `Windows e ${programs} ${plural(programs, 'programma', 'programmi')}, ${toFix} da sistemare` : ''}
>
  {#snippet actions()}
    {#if ready && app.phase === 'done'}
      {#if updatable.length > 1}
        <button type="button" class="button" disabled={busy} onclick={onupdateall}>Aggiorna tutti con WinGet ({updatable.length})</button>
      {/if}
      <button type="button" class="button" onclick={() => app.exportCsv()}>Esporta in CSV</button>
    {/if}
  {/snippet}
</SectionHeader>

{#if !ready}
  <div class="empty card">
    {#if app.phase === 'failed'}
      <p>L'ultimo controllo non è partito, quindi qui non c'è ancora niente.</p>
      <a class="button" href={sectionHref('panoramica')}>Vedi il motivo nella Panoramica</a>
    {:else}
      <p>L'elenco si riempie con il primo controllo del PC.</p>
      <button type="button" class="button primary" onclick={() => app.check()}>Controlla il PC</button>
    {/if}
  </div>
{:else}
  <div class={['columns', { wide }]}>
    <ProgramList {app} {filter} onselect={select} />
    {#if wide}
      <aside class="side" aria-label="Dettagli del programma scelto">
        {#if app.selected}
          <Detail {app} item={app.selected} {onupdate} {onaccept} />
        {:else}
          <div class="pick">
            <p><strong>Scegli un programma dall'elenco.</strong></p>
            <p class="muted">Qui vedi perché ha quel livello, le vulnerabilità con le loro fonti e cosa puoi fare.</p>
          </div>
        {/if}
      </aside>
    {/if}
  </div>

  {#if !wide}
    <Dialog open={detailOpen && app.selected !== null} title={app.selected?.name ?? 'Dettagli'} onclose={() => (detailOpen = false)} wide>
      {#if app.selected}
        <Detail {app} item={app.selected} compact {onupdate} {onaccept} />
      {/if}
    </Dialog>
  {/if}
{/if}

<style>
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    align-items: start;
  }

  .columns.wide {
    /* The card beside the list grows with the window, from 400 pixels to a third of it */
    grid-template-columns: minmax(0, 1fr) minmax(400px, 36%);
  }

  .side {
    position: sticky;
    top: 16px;
    max-height: calc(100vh - 32px);
    overflow-y: auto;
    padding: 20px;
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    background: var(--card);
  }

  .pick {
    display: grid;
    gap: 6px;
  }

  .empty {
    display: grid;
    justify-items: start;
    gap: 12px;
  }
</style>
