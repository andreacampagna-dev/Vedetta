<script lang="ts">
  // The column on the left in a wide window: name, sections, last check and
  // the button to check again, which stays in the same place in every section.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { whenChecked } from '../lib/format.ts'
  import type { Router } from '../lib/router.svelte.ts'
  import CheckButton from './CheckButton.svelte'
  import Logo from './Logo.svelte'
  import NavList from './NavList.svelte'

  let { app, router }: { app: VedettaApp; router: Router } = $props()
</script>

<aside class="sidebar" aria-label="Vedetta">
  <div class="brand">
    <Logo />
    <span class="name">Vedetta</span>
  </div>
  <NavList {app} {router} />
  <div class="foot">
    {#if app.report && app.phase !== 'running'}
      <p class="when">Ultimo controllo {whenChecked(app.report.checkedAt)}</p>
    {/if}
    <CheckButton {app} />
  </div>
</aside>

<style>
  .sidebar {
    position: sticky;
    top: 0;
    display: flex;
    flex-direction: column;
    gap: 24px;
    height: 100vh;
    padding: 20px 14px;
    border-right: 1px solid var(--line);
    background: var(--card);
    overflow-y: auto;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 8px;
  }

  .name {
    font-size: var(--size-l);
    font-weight: 750;
  }

  .foot {
    display: grid;
    gap: 10px;
    margin-top: auto;
    padding: 0 4px;
  }

  .when {
    color: var(--muted);
    font-size: var(--size-s);
  }
</style>
