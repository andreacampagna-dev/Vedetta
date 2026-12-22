<script lang="ts">
  import { tick } from 'svelte'
  import AcceptDialog from './components/AcceptDialog.svelte'
  import DemoBanner from './components/DemoBanner.svelte'
  import PrintReport from './components/PrintReport.svelte'
  import Sidebar from './components/Sidebar.svelte'
  import TopBar from './components/TopBar.svelte'
  import UpdateAllDialog from './components/UpdateAllDialog.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'
  import { VedettaApp } from './lib/app.svelte.ts'
  import { Router, SECTION_TITLE } from './lib/router.svelte.ts'
  import type { Assessment } from './lib/types.ts'
  import Guide from './sections/Guide.svelte'
  import HistorySection from './sections/HistorySection.svelte'
  import Overview from './sections/Overview.svelte'
  import Programs from './sections/Programs.svelte'
  import Settings from './sections/Settings.svelte'
  import WindowsSection from './sections/WindowsSection.svelte'

  const app = new VedettaApp()
  const router = new Router()
  void app.start()

  let toUpdate = $state<Assessment | null>(null)
  let toAccept = $state<Assessment | null>(null)
  let toUpdateAll = $state<Assessment[]>([])
  let sideNav = $state(true)
  let wide = $state(true)
  let systemDark = $state(false)
  let main = $state<HTMLElement>()

  function watch(query: string, set: (matches: boolean) => void) {
    const list = matchMedia(query)
    set(list.matches)
    const change = (event: MediaQueryListEvent) => set(event.matches)
    list.addEventListener('change', change)
    return () => list.removeEventListener('change', change)
  }

  // The sidebar from 880 pixels; the details beside the list from 1240
  $effect(() => watch('(min-width: 880px)', matches => (sideNav = matches)))
  $effect(() => watch('(min-width: 1240px)', matches => (wide = matches)))
  $effect(() => watch('(prefers-color-scheme: dark)', matches => (systemDark = matches)))

  $effect(() => {
    const theme = app.settings.theme
    document.documentElement.dataset.theme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme
  })

  $effect(() => {
    document.title = router.section === 'panoramica' ? 'Vedetta' : `${SECTION_TITLE[router.section]} - Vedetta`
  })

  // After a move between sections the focus goes to the new title, from the top
  $effect(() => {
    if (router.moves === 0) return
    void tick().then(() => {
      window.scrollTo(0, 0)
      main?.querySelector<HTMLElement>('h1')?.focus()
    })
  })

  const demo = $derived(app.platform?.mode === 'demo')

  function confirmUpdate(item: Assessment) {
    toUpdate = null
    void app.upgrade(item)
  }

  function confirmUpdateAll(items: Assessment[]) {
    toUpdateAll = []
    void app.upgradeAll(items)
  }

  async function confirmAccept(item: Assessment, days: number, note: string) {
    toAccept = null
    await app.accept(item, days, note)
  }

  const askUpdateAll = () => (toUpdateAll = app.openItems.filter(item => item.update?.wingetId))
  const askUpdate = (item: Assessment) => (toUpdate = item)
  const askAccept = (item: Assessment) => (toAccept = item)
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
  <div class={['shell', { 'with-sidebar': sideNav }]}>
    <button type="button" class="skip button" onclick={() => main?.querySelector<HTMLElement>('h1')?.focus()}>Vai al contenuto</button>
    {#if sideNav}
      <Sidebar {app} {router} />
    {:else}
      <TopBar {app} {router} />
    {/if}

    <div class="content">
      {#if app.platform && demo}
        <DemoBanner platform={app.platform} />
      {/if}

      <main class="page" bind:this={main}>
        {#if router.section === 'panoramica'}
          <Overview {app} onupdate={askUpdate} onupdateall={askUpdateAll} />
        {:else if router.section === 'programmi'}
          <Programs {app} filter={router.filter} {wide} onupdate={askUpdate} onaccept={askAccept} onupdateall={askUpdateAll} />
        {:else if router.section === 'windows'}
          <WindowsSection {app} {wide} onupdate={askUpdate} onaccept={askAccept} />
        {:else if router.section === 'storico'}
          <HistorySection {app} />
        {:else if router.section === 'impostazioni'}
          <Settings {app} />
        {:else}
          <Guide />
        {/if}
      </main>
    </div>
  </div>

  <UpdateDialog item={toUpdate} {demo} onconfirm={confirmUpdate} onclose={() => (toUpdate = null)} />
  <UpdateAllDialog items={toUpdateAll} {demo} onconfirm={confirmUpdateAll} onclose={() => (toUpdateAll = [])} />
  <AcceptDialog item={toAccept} onconfirm={confirmAccept} onclose={() => (toAccept = null)} />

  {#if app.batch}
    <div class="batch" role="status">
      {#if app.batch.done < app.batch.total}
        Aggiornamento {app.batch.done + 1} di {app.batch.total}: {app.batch.current}
      {:else}
        Aggiornamenti finiti, nuovo controllo in corso…
      {/if}
      <progress max={app.batch.total} value={app.batch.done} aria-label="Aggiornamenti fatti"></progress>
    </div>
  {/if}
  <div class={['notice', { visible: app.notice !== '' }]} role="status" aria-live="polite">{app.notice}</div>

  <PrintReport {app} />
{/if}

<style>
  .shell {
    min-height: 100vh;
  }

  .shell.with-sidebar {
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
  }

  .content {
    min-width: 0;
  }

  /* minmax(0, 1fr): a wide child (the chart measures its own width) can
     never push the column, and the page, past the window */
  /* The page uses the whole window; only past 2000 pixels (an ultrawide
     screen) it stops growing and stays in the middle */
  .page {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    max-width: 2000px;
    margin-inline: auto;
    padding: 24px 28px 48px;
  }

  .page:focus {
    outline: none;
  }

  /* Hidden until the keyboard reaches it */
  .skip {
    position: fixed;
    top: 8px;
    left: 8px;
    z-index: 20;
    transform: translateY(-200%);
  }

  .skip:focus-visible {
    transform: none;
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
  .notice,
  .batch {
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
  }

  .notice {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease;
  }

  .notice.visible {
    opacity: 1;
  }

  .batch {
    display: grid;
    gap: 8px;
    width: min(420px, calc(100vw - 32px));
    bottom: 84px;
  }

  .batch progress {
    width: 100%;
    height: 6px;
    accent-color: var(--bg);
  }

  @media (max-width: 640px) {
    .page {
      gap: 16px;
      padding: 16px 16px 40px;
    }
  }
</style>
