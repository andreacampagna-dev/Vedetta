<script lang="ts">
  // In a narrow window the sections move into a drawer: a modal <dialog>, so
  // the focus stays inside and Escape closes it, like every other dialog.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { whenChecked } from '../lib/format.ts'
  import type { Router } from '../lib/router.svelte.ts'
  import CheckButton from './CheckButton.svelte'
  import Logo from './Logo.svelte'
  import NavList from './NavList.svelte'

  let { app, router }: { app: VedettaApp; router: Router } = $props()

  let drawer: HTMLDialogElement
  const open = () => drawer.showModal()
  const close = () => drawer.close()

  // A click on the dark area around the drawer closes it
  function outside(event: MouseEvent) {
    if (event.target === drawer) close()
  }
</script>

<header class="bar">
  <button type="button" class="button quiet menu" aria-haspopup="dialog" onclick={open}>
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
    Sezioni
  </button>
  <span class="brand"><Logo size={26} /><span class="name">Vedetta</span></span>
  <CheckButton {app} compact />
</header>

<dialog bind:this={drawer} class="drawer" aria-label="Sezioni di Vedetta" onclick={outside}>
  <div class="inside">
    <div class="head">
      <span class="brand"><Logo size={26} /><span class="name">Vedetta</span></span>
      <button type="button" class="button quiet" onclick={close}>Chiudi</button>
    </div>
    <NavList {app} {router} onpick={close} />
    {#if app.report && app.phase !== 'running'}
      <p class="when">Ultimo controllo {whenChecked(app.report.checkedAt)}</p>
    {/if}
  </div>
</dialog>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line);
    background: var(--card);
  }

  .menu {
    padding: 8px 10px;
  }

  .brand {
    display: inline-flex;
    flex: 1 1 auto;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .name {
    font-weight: 750;
  }

  .drawer {
    width: min(320px, calc(100vw - 48px));
    height: 100vh;
    max-height: 100vh;
    margin: 0 auto 0 0;
    border: 0;
    border-right: 1px solid var(--line);
    border-radius: 0;
  }

  /* Fills the drawer, so only a click on the dark area outside closes it */
  .inside {
    display: grid;
    align-content: start;
    gap: 20px;
    min-height: 100%;
    padding: 14px;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-left: 6px;
  }

  .when {
    padding: 0 12px;
    color: var(--muted);
    font-size: var(--size-s);
  }

  /* On a phone the bar keeps the buttons; the drawer still says the name */
  @media (max-width: 420px) {
    .bar .name {
      display: none;
    }
  }
</style>
