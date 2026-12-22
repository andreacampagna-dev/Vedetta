<script lang="ts">
  import type { Platform } from '../lib/types.ts'

  let { platform }: { platform: Platform } = $props()
</script>

<aside class="demo" aria-label="Modalità prova">
  {#if platform.runtime === 'browser'}
    <p>
      <strong>Modalità prova.</strong> L'elenco dei programmi è inventato e non riguarda il tuo computer. Le vulnerabilità sono
      dati reali dei cataloghi KEV e NVD, copiati il 22 dicembre 2026, ma solo una parte; l'EPSS non viene scaricato. L'app per
      Windows controlla il PC vero e scarica tutto.
    </p>
  {:else}
    <p>
      <strong>Modalità prova.</strong> L'elenco dei programmi è inventato e non riguarda questo computer. Le vulnerabilità
      vengono scaricate davvero dai cataloghi pubblici.
    </p>
  {/if}
</aside>

<style>
  .demo {
    padding: 10px 24px;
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
