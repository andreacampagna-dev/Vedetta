<script lang="ts">
  import AcceptDialog from './components/AcceptDialog.svelte'
  import DemoBanner from './components/DemoBanner.svelte'
  import Detail from './components/Detail.svelte'
  import Dialog from './components/Dialog.svelte'
  import Header from './components/Header.svelte'
  import HowDialog from './components/HowDialog.svelte'
  import ProgramList from './components/ProgramList.svelte'
  import SettingsDialog from './components/SettingsDialog.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'
  import Verdict from './components/Verdict.svelte'
  import { VedettaApp } from './lib/app.svelte.ts'
  import type { Assessment } from './lib/types.ts'

  const app = new VedettaApp()
  void app.start()

  let showSettings = $state(false)
  let showHow = $state(false)
  let toUpdate = $state<Assessment | null>(null)
  let toAccept = $state<Assessment | null>(null)
  let detailOpen = $state(false)
  let wide = $state(true)
  let systemDark = $state(false)

  // Two columns from 1100 pixels; below, the details open over the list
  $effect(() => {
    const query = matchMedia('(min-width: 1100px)')
    wide = query.matches
    const change = (event: MediaQueryListEvent) => (wide = event.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  })

  $effect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    systemDark = query.matches
    const change = (event: MediaQueryListEvent) => (systemDark = event.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  })

  $effect(() => {
    const theme = app.settings.theme
    document.documentElement.dataset.theme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme
  })

  const showList = $derived((app.phase === 'done' || app.phase === 'running') && app.items.length > 0)
  const demo = $derived(app.platform?.mode === 'demo')

  function select(item: Assessment) {
    app.selectedKey = item.key
    if (!wide) detailOpen = true
  }

  function confirmUpdate(item: Assessment) {
    toUpdate = null
    void app.upgrade(item)
  }

  async function confirmAccept(item: Assessment, days: number, note: string) {
    toAccept = null
    await app.accept(item, days, note)
  }
</script>

{#if app.startError}
  <main class="fatal">
    <h1>Vedetta non riesce a partire.</h1>
    <p>{app.startError}</p>
  </main>
{:else if !app.ready}
  <main class="fatal" aria-busy="true">
    <p class="muted">Apertura di Vedetta…</p>
  </main>
{:else}
  <Header {app} onhow={() => (showHow = true)} onsettings={() => (showSettings = true)} />
  {#if app.platform && demo}
    <DemoBanner platform={app.platform} />
  {/if}

  <main class="page">
    <Verdict {app} onsettings={() => (showSettings = true)} />

    {#if showList}
      <div class="columns">
        <ProgramList {app} onselect={select} />
        {#if wide}
          <aside class="side" aria-label="Dettagli del programma scelto">
            {#if app.selected}
              <Detail {app} item={app.selected} onupdate={item => (toUpdate = item)} onaccept={item => (toAccept = item)} />
            {:else}
              <div class="pick">
                <p><strong>Scegli un programma dall'elenco.</strong></p>
                <p class="muted">Qui vedi perché ha quel livello, le vulnerabilità con le loro fonti e cosa puoi fare.</p>
              </div>
            {/if}
          </aside>
        {/if}
      </div>
    {/if}
  </main>

  {#if !wide}
    <Dialog open={detailOpen && app.selected !== null} title={app.selected?.name ?? 'Dettagli'} onclose={() => (detailOpen = false)} wide>
      {#if app.selected}
        <Detail {app} item={app.selected} compact onupdate={item => (toUpdate = item)} onaccept={item => (toAccept = item)} />
      {/if}
    </Dialog>
  {/if}

  <UpdateDialog item={toUpdate} {demo} onconfirm={confirmUpdate} onclose={() => (toUpdate = null)} />
  <AcceptDialog item={toAccept} onconfirm={confirmAccept} onclose={() => (toAccept = null)} />
  <SettingsDialog {app} open={showSettings} onclose={() => (showSettings = false)} />
  <HowDialog open={showHow} onclose={() => (showHow = false)} />

  <div class={['notice', { visible: app.notice !== '' }]} role="status" aria-live="polite">{app.notice}</div>
{/if}

<style>
  .page {
    display: grid;
    gap: 24px;
    max-width: 1440px;
    margin: 0 auto;
    padding: 24px;
  }

  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(360px, 440px);
    gap: 24px;
    align-items: start;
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

  .fatal {
    display: grid;
    place-content: center;
    gap: 8px;
    min-height: 100vh;
    padding: 24px;
    text-align: center;
  }

  /* Messages after an action: above the page, so they have the only shadow besides dialogs */
  .notice {
    position: fixed;
    left: 50%;
    bottom: 20px;
    z-index: 10;
    max-width: min(560px, calc(100vw - 32px));
    padding: 12px 18px;
    border-radius: var(--radius-panel);
    background: var(--ink);
    color: var(--bg);
    box-shadow: var(--shadow);
    transform: translateX(-50%);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease;
  }

  .notice.visible {
    opacity: 1;
  }

  @media (max-width: 1099px) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 640px) {
    .page {
      gap: 16px;
      padding: 16px;
    }
  }
</style>
