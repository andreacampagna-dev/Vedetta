<script lang="ts">
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { whenChecked } from '../lib/format.ts'

  let { app, onhow, onsettings }: { app: VedettaApp; onhow: () => void; onsettings: () => void } = $props()

  const running = $derived(app.phase === 'running')
</script>

<header class="bar">
  <div class="brand">
    <svg class="logo" viewBox="0 0 256 256" aria-hidden="true">
      <rect x="8" y="8" width="240" height="240" rx="54" fill="#10303A" />
      <path d="M8 156 H248 V194 A54 54 0 0 1 194 248 H62 A54 54 0 0 1 8 194 Z" fill="#0A222A" />
      <rect x="50" y="112" width="36" height="40" rx="5" fill="#5E918B" />
      <rect x="110" y="52" width="36" height="100" rx="5" fill="#F2B544" />
      <rect x="170" y="104" width="36" height="48" rx="5" fill="#5E918B" />
      <rect x="32" y="148" width="192" height="12" rx="6" fill="#9CC3BE" />
    </svg>
    <span class="name">Vedetta</span>
    {#if app.report && !running}
      <span class="when">Ultimo controllo {whenChecked(app.report.checkedAt)}</span>
    {/if}
  </div>
  <nav class="actions" aria-label="Azioni">
    <button type="button" class="button quiet" onclick={onhow}>Come funziona</button>
    <button type="button" class="button quiet" onclick={onsettings}>Impostazioni</button>
    {#if app.phase !== 'idle'}
      <button type="button" class="button primary" disabled={running || app.upgrading !== null} onclick={() => app.check()}>
        {running ? 'Controllo in corso…' : 'Controlla di nuovo'}
      </button>
    {/if}
  </nav>
</header>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 20px;
    padding: 12px 24px;
    border-bottom: 1px solid var(--line);
    background: var(--card);
  }

  .brand {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
  }

  .logo {
    width: 30px;
    height: 30px;
    flex: none;
  }

  .name {
    font-size: var(--size-l);
    font-weight: 750;
  }

  .when {
    color: var(--muted);
    font-size: var(--size-s);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  @media (max-width: 640px) {
    .bar {
      padding: 10px 16px;
    }

    .actions {
      width: 100%;
    }

    .actions .button {
      flex: 1 1 auto;
      min-height: 44px;
    }
  }
</style>
