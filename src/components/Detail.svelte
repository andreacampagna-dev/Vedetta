<script lang="ts">
  // Everything Vedetta knows about one program: the reason of the level,
  // what to do, the vulnerabilities and where each fact comes from.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { LEVEL_WORD, longDate, today, withIds } from '../lib/format.ts'
  import type { Assessment } from '../lib/types.ts'
  import { isAccepted } from '../lib/verdict.ts'
  import CveList from './CveList.svelte'
  import LevelMark from './LevelMark.svelte'

  let {
    app,
    item,
    onupdate,
    onaccept,
    compact = false,
    windowsButton = true
  }: {
    app: VedettaApp
    item: Assessment
    onupdate: (item: Assessment) => void
    onaccept: (item: Assessment) => void
    // Inside a dialog the name is already its title
    compact?: boolean
    // The Windows section has its own button for Windows Update
    windowsButton?: boolean
  } = $props()

  const accepted = $derived(isAccepted(item, app.settings.accepted, today()))
  const label = $derived(item.catalog?.label ?? item.name)
  const busy = $derived(app.upgrading !== null || app.batch !== null || app.phase === 'running')
  const epssMissing = $derived(item.gaps.includes('epss-missing'))
  const demoBrowser = $derived(app.platform?.runtime === 'browser')

  const EOL_PAGES: Record<string, string> = {
    windows: 'https://endoflife.date/windows',
    'windows-server': 'https://endoflife.date/windows-server',
    python: 'https://endoflife.date/python',
    nodejs: 'https://endoflife.date/nodejs',
    office: 'https://endoflife.date/office'
  }
</script>

<article class="detail" aria-label={compact ? item.name : undefined} aria-labelledby={compact ? undefined : 'detail-title'}>
  {#if !compact}
    <header>
      <h2 id="detail-title">{item.name}</h2>
      {#if item.publisher}<p class="muted small">{item.publisher}</p>{/if}
    </header>
  {:else if item.publisher}
    <p class="muted small">{item.publisher}</p>
  {/if}

  <section class="state">
    <p class="level {item.pending ? 'na' : item.level}">
      <LevelMark level={item.level} pending={item.pending} />
      <strong>{item.pending ? 'In verifica' : LEVEL_WORD[item.level]}</strong>
    </p>
    <p>{#each withIds(item.reason) as part, i (i)}{#if part.id}<span class="id">{part.text}</span>{:else}{part.text}{/if}{/each}</p>
    {#if accepted}
      <p class="accepted">
        Rischio accettato fino al {longDate(accepted.until)}{accepted.note ? `: ${accepted.note}` : '.'}
      </p>
    {/if}
  </section>

  <dl class="versions">
    {#if item.kind === 'os'}
      <div><dt>Versione</dt><dd class="mono">{item.comparedVersion ?? 'sconosciuta'}</dd></div>
    {:else}
      <div><dt>Installata</dt><dd class="mono">{item.version ?? 'non indicata'}</dd></div>
      {#if item.comparedVersion && item.comparedVersion !== item.version}
        <div><dt>Confrontata</dt><dd class="mono">{item.comparedVersion}</dd></div>
      {/if}
    {/if}
    {#if item.update?.via === 'winget'}
      <div><dt>Disponibile</dt><dd class="mono">{item.update.version ?? 'sì'}</dd></div>
    {/if}
    {#if item.fixedIn}
      <div><dt>{item.kind === 'os' ? 'Build con le correzioni' : 'Versione con le correzioni'}</dt><dd class="mono">{item.fixedIn}</dd></div>
    {/if}
  </dl>

  {#if !item.pending && item.level !== 'ok'}
    <div class="actions">
      {#if item.update?.via === 'windows-update'}
        {#if windowsButton}
          <button type="button" class="button primary" onclick={() => app.open('ms-settings:windowsupdate')}>Apri Windows Update</button>
        {/if}
      {:else if item.update?.wingetId}
        <button type="button" class="button primary" disabled={busy} onclick={() => onupdate(item)}>
          {app.upgrading === item.key ? 'Aggiornamento in corso…' : `Aggiorna ${label}`}
        </button>
      {/if}
      {#if item.level !== 'na'}
        {#if accepted}
          <button type="button" class="button" onclick={() => app.revoke(item.key)}>Annulla l'accettazione</button>
        {:else}
          <button type="button" class="button" onclick={() => onaccept(item)}>Accetto il rischio</button>
        {/if}
      {/if}
    </div>
    {#if item.update?.via === 'winget' && !item.update.wingetId}
      <p class="small muted">WinGet segnala la nuova versione ma non può installarla da qui: aggiorna il programma dal suo menu o dal sito del produttore.</p>
    {:else if !item.update && item.kind === 'program' && (item.kevHits.length || item.otherHits.length || item.eol?.isEol)}
      <p class="small muted">WinGet non ha un aggiornamento per questo programma: controlla dal suo menu o sul sito del produttore.</p>
    {/if}
  {/if}

  {#if item.kevHits.length}
    <section>
      <h3>Già sfruttate dagli attaccanti</h3>
      <CveList hits={item.kevHits} {epssMissing} />
    </section>
  {/if}

  {#if item.otherHits.length}
    <section>
      <h3>{item.kevHits.length ? 'Altre vulnerabilità di questa versione' : 'Vulnerabilità di questa versione'}</h3>
      <CveList hits={item.otherHits} {epssMissing} />
    </section>
  {/if}

  {#if item.eol}
    <section>
      <h3>Supporto</h3>
      <p>
        {#if item.eol.isEol}
          La versione {item.eol.release} non riceve più aggiornamenti{item.eol.eolFrom ? ` dal ${longDate(item.eol.eolFrom)}` : ''}.
        {:else}
          La versione {item.eol.release} riceve aggiornamenti{item.eol.eolFrom ? ` fino al ${longDate(item.eol.eolFrom)}` : ''}.
        {/if}
        {#if item.eol.eoesFrom}Con gli aggiornamenti estesi (ESU) fino al {longDate(item.eol.eoesFrom)}.{/if}
        {#if item.eol.latest}L'ultima uscita di questo ramo è la <span class="mono">{item.eol.latest}</span>.{/if}
      </p>
      {#if EOL_PAGES[item.eol.product]}
        <p class="small"><a class="tap" href={EOL_PAGES[item.eol.product]} target="_blank" rel="noreferrer">Date su endoflife.date</a></p>
      {/if}
    </section>
  {/if}

  <section class="how">
    <h3>Come l'ho valutato</h3>
    <ul class="small">
      {#if item.registryName && item.registryName !== item.name}<li>Nome nel registro: {item.registryName}.</li>{/if}
      {#if item.catalog && item.catalog.targets.length}
        <li>
          Cercato nell'NVD come <span class="mono">{item.catalog.targets.map(t => t.split(':').slice(1).join(':').replace(/\\/g, '')).join(', ')}</span>.
          Nome verificato su
          {#each item.catalog.verifiedWith as id, i (id)}<a class="mono" href="https://nvd.nist.gov/vuln/detail/{id}" target="_blank" rel="noreferrer">{id}</a>{i < item.catalog.verifiedWith.length - 1 ? ', ' : '.'}{/each}
        </li>
      {/if}
      {#if item.gaps.includes('not-in-catalog')}
        <li>Il programma non è nel catalogo di Vedetta: un nome di prodotto indovinato troverebbe spesso le vulnerabilità di un altro programma.</li>
      {/if}
      {#if item.gaps.includes('cves-not-comparable')}
        <li>L'NVD registra le vulnerabilità di questo prodotto senza indicare le versioni interessate, quindi controllo solo la fine del supporto.</li>
      {/if}
      {#if item.gaps.includes('nvd-error')}<li>I dati dell'NVD per questo prodotto non sono arrivati.</li>{/if}
      {#if item.gaps.includes('eol-error') || item.gaps.includes('eol-unknown')}
        <li>Non ho trovato la data di fine supporto di questa versione.</li>
      {/if}
      {#if item.kind === 'os' && item.gaps.includes('eol-unknown') && item.registryName?.includes('LTSC')}
        <li>Per le edizioni LTSC la fine del supporto non viene verificata.</li>
      {/if}
      {#if epssMissing}<li>Le probabilità EPSS non sono state scaricate in questo controllo.</li>{/if}
      {#if item.unversioned > 0}
        <li>
          {item.unversioned === 1 ? 'Una vulnerabilità recente non indica' : `${item.unversioned} vulnerabilità recenti non indicano`} le versioni
          interessate: non {item.unversioned === 1 ? 'è conteggiata' : 'sono conteggiate'}.
        </li>
      {/if}
      {#if demoBrowser && item.catalog}
        <li>Modalità prova: qui ci sono solo le CVE copiate per la demo il 22 dicembre 2026.</li>
      {/if}
    </ul>
  </section>
</article>

<style>
  .detail {
    display: grid;
    gap: 20px;
    align-content: start;
  }

  h2 {
    font-size: var(--size-xl);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  h3 {
    margin-bottom: 8px;
    font-size: var(--size-l);
  }

  .small {
    font-size: var(--size-s);
  }

  .state {
    display: grid;
    gap: 6px;
  }

  .level {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--size-l);
    color: var(--c);
  }

  .critico {
    --c: var(--critico);
  }
  .alto {
    --c: var(--alto);
  }
  .medio {
    --c: var(--medio);
  }
  .basso {
    --c: var(--basso);
  }
  .ok {
    --c: var(--ok);
  }
  .na {
    --c: var(--na);
  }

  .id {
    white-space: nowrap;
  }

  .accepted {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--brand-soft);
    font-size: var(--size-s);
  }

  .versions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 28px;
    margin: 0;
  }

  .versions div {
    display: grid;
  }

  dt {
    color: var(--muted);
    font-size: var(--size-s);
  }

  dd {
    margin: 0;
    font-size: var(--size-l);
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .how ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 18px;
  }
</style>
