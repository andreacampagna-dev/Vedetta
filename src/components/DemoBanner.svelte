<script lang="ts">
  import type { Platform } from '../lib/types.ts'

  let { platform }: { platform: Platform } = $props()
</script>

<aside class="demo" aria-label="Modalità prova">
  {#if platform.runtime === 'browser'}
    <p>
      <strong>Modalità prova.</strong> Il PC è inventato e non è il tuo computer: programmi, cronologia di Windows Update (con
      aggiornamenti reali di Microsoft) e controlli passati dello storico. Le vulnerabilità sono dati reali dei cataloghi KEV e
      NVD, copiati il 22 dicembre 2026, ma solo una parte; l'EPSS non viene scaricato. L'app per Windows controlla il PC vero e
      scarica tutto.
    </p>
  {:else}
    <p>
      <strong>Modalità prova.</strong> L'elenco dei programmi e la cronologia di Windows Update sono inventati e non riguardano
      questo computer. Le vulnerabilità vengono scaricate davvero dai cataloghi pubblici.
    </p>
  {/if}
</aside>

<style>
  /* The text starts where the page below starts, also on an ultrawide
     screen, where the page stops at 2000 pixels and stays in the middle */
  .demo {
    padding: 10px max(28px, calc((100% - 2000px) / 2 + 28px));
    border-bottom: 1px solid var(--line);
    background: var(--brand-soft);
    font-size: var(--size-s);
  }

  p {
    max-width: 110ch;
  }

  @media (max-width: 640px) {
    .demo {
      padding: 10px 16px;
    }
  }
</style>
