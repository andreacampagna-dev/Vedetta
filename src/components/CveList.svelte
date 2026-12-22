<script lang="ts">
  // The vulnerabilities of one program, shortest form first. Descriptions
  // stay in English, as NVD and CISA publish them.
  import { longDate, percent, score, severityWord } from '../lib/format.ts'
  import type { CveHit } from '../lib/types.ts'

  let { hits, limit = 6, epssMissing = false }: { hits: CveHit[]; limit?: number; epssMissing?: boolean } = $props()

  let all = $state(false)
  const shown = $derived(all ? hits : hits.slice(0, limit))
</script>

<ul class="cves">
  {#each shown as hit (hit.id)}
    <li>
      <div class="top">
        <a class="mono id" href="https://nvd.nist.gov/vuln/detail/{hit.id}" target="_blank" rel="noreferrer">{hit.id}</a>
        {#if hit.cvss}
          <span>CVSS {score(hit.cvss.score)} ({severityWord(hit.cvss.severity)})</span>
        {:else}
          <span class="muted">Senza punteggio CVSS</span>
        {/if}
        {#if hit.epss}
          <span>EPSS {percent(hit.epss.epss)}</span>
        {:else if epssMissing}
          <span class="muted">EPSS non disponibile</span>
        {/if}
      </div>
      {#if hit.kev}
        <p class="name">{hit.kev.name ?? hit.id}</p>
        <p class="facts">
          Nel catalogo KEV dal {longDate(hit.kev.added)}.
          {#if hit.kev.ransomware === 'Known'}Usata in campagne ransomware.{/if}
          {#if hit.kev.due}Scadenza per le agenzie federali USA: {longDate(hit.kev.due)}.{/if}
        </p>
        {#if hit.kev.action}
          <p class="quote"><span class="muted">Azione indicata dalla CISA:</span> <span lang="en">{hit.kev.action}</span></p>
        {/if}
      {:else}
        <p class="desc" lang="en">{hit.description}</p>
      {/if}
      <p class="facts muted">
        Pubblicata il {longDate(hit.published)}.
        {#if hit.fixedIn}Corretta nella versione <span class="mono">{hit.fixedIn}</span>.{:else if hit.fixedAfter}Riguarda le versioni fino alla <span class="mono">{hit.fixedAfter}</span>.{/if}
      </p>
    </li>
  {/each}
</ul>
{#if hits.length > limit}
  <button type="button" class="link more" onclick={() => (all = !all)}>
    {all ? 'Mostra meno' : `Mostra tutte (${hits.length})`}
  </button>
{/if}

<style>
  .cves {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    gap: 4px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line);
  }

  li:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    align-items: baseline;
    font-size: var(--size-s);
  }

  .id {
    font-size: var(--size-m);
    font-weight: 650;
  }

  .name {
    font-weight: 650;
  }

  .desc {
    display: -webkit-box;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .facts,
  .quote {
    font-size: var(--size-s);
  }

  .more {
    justify-self: start;
    margin-top: 4px;
    font-size: var(--size-s);
  }

  @media (pointer: coarse) {
    .more {
      min-height: 44px;
    }
  }
</style>
