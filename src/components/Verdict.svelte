<script lang="ts">
  // The focal point of the window: how the PC is doing, in one sentence,
  // with the horizon under it. The same place shows the first start, the
  // progress of a check and the errors.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { daysBetween, LEVEL_COUNT, plural, today } from '../lib/format.ts'
  import { sectionHref } from '../lib/router.svelte.ts'
  import type { Level } from '../lib/types.ts'
  import { LEVELS } from '../lib/types.ts'
  import { countLevels, isAccepted, verdict } from '../lib/verdict.ts'
  import Horizon from './Horizon.svelte'
  import LevelMark from './LevelMark.svelte'

  let { app }: { app: VedettaApp } = $props()

  const day = today()
  const parked = $derived(new Set(app.items.filter(item => isAccepted(item, app.settings.accepted, day)).map(item => item.key)))
  const open = $derived(app.items.filter(item => !parked.has(item.key)))
  const result = $derived(verdict(open))
  const counts = $derived(countLevels(open))
  const programs = $derived(app.items.filter(item => item.kind === 'program'))
  const inCatalog = $derived(programs.filter(item => item.catalog).length)

  const STATE_WORD = { waiting: 'in attesa', running: 'in corso', done: 'fatto', failed: 'non riuscito', skipped: 'non serve' } as const

  const progressValue = $derived.by(() => {
    const steps = app.steps.filter(step => step.id !== 'nvd')
    const finished = steps.filter(step => ['done', 'failed', 'skipped'].includes(step.state)).length
    const nvdPart = app.nvdTotal ? app.nvdDone / app.nvdTotal : app.steps.find(s => s.id === 'nvd')?.state === 'skipped' ? 1 : 0
    return finished + nvdPart * 4
  })
  const progressMax = $derived(app.steps.length - 1 + 4)

  const levelsShown = $derived(LEVELS.filter(level => counts[level] > 0) as Level[])
  const age = $derived(app.report ? daysBetween(app.report.checkedAt) : 0)
</script>

<section class="verdict" aria-labelledby="verdict-title" aria-busy={app.phase === 'running'}>
  {#if app.phase === 'idle'}
    <div class="intro">
      <h2 id="verdict-title">Vedetta non ha ancora controllato questo PC.</h2>
      <p class="lead">
        Legge i programmi installati, cerca gli aggiornamenti con WinGet e confronta ogni versione con i cataloghi pubblici
        delle vulnerabilità: KEV della CISA, NVD, EPSS e le date di fine supporto.
      </p>
      <div class="row">
        <button type="button" class="button primary big" onclick={() => app.check()}>Controlla il PC</button>
      </div>
      <p class="small muted">
        Dal PC non esce l'elenco dei programmi: all'NVD arriva solo il nome dei prodotti da cercare, senza versioni né nome del
        computer.
      </p>
    </div>
  {:else if app.phase === 'failed'}
    <div class="intro">
      <h2 id="verdict-title">Il controllo non è partito.</h2>
      <p class="lead">{app.failure?.message}</p>
      {#if app.failure?.details}
        <details>
          <summary>Dettagli tecnici</summary>
          <pre>{app.failure.details}</pre>
        </details>
      {/if}
      <div class="row">
        <button type="button" class="button primary" onclick={() => app.check()}>Riprova</button>
        {#if app.report}
          <button type="button" class="button" onclick={() => app.showLastReport()}>Mostra l'ultimo controllo</button>
        {/if}
      </div>
    </div>
  {:else if app.phase === 'running'}
    <div class="intro">
      <h2 id="verdict-title">Controllo in corso…</h2>
      <p class="lead" aria-live="polite">
        {#if app.nvdNow}
          Vulnerabilità di {app.nvdNow} ({Math.min(app.nvdDone + 1, app.nvdTotal)} di {app.nvdTotal})
        {:else}
          {app.steps.find(step => step.state === 'running')?.label ?? 'Preparazione'}
        {/if}
      </p>
      <progress max={progressMax} value={progressValue} aria-label="Avanzamento del controllo"></progress>
      <ol class="steps">
        {#each app.steps as step (step.id)}
          <li class={step.state}>
            <span class="step-label">{step.label}</span>
            <span class="step-state">{STATE_WORD[step.state]}{step.detail ? `, ${step.detail}` : ''}</span>
          </li>
        {/each}
      </ol>
      {#if app.platform?.runtime === 'electron' && !app.settings.hasNvdKey}
        <p class="small muted">
          Senza chiave API l'NVD accetta 5 richieste ogni 30 secondi, quindi il primo controllo può durare qualche minuto.
          <a href={sectionHref('impostazioni')}>Aggiungi una chiave gratuita</a>
        </p>
      {/if}
    </div>
    {#if app.items.length}
      <Horizon items={app.items} />
    {/if}
  {:else}
    <div class="intro">
      <h2 id="verdict-title">{result.title}</h2>
      <p class="lead">{result.detail}</p>
    </div>
    <Horizon items={app.items} {parked} />
    <ul class="legend" aria-label="Quanti per livello">
      {#each levelsShown as level (level)}
        <li>
          <a href={sectionHref('programmi', level)}><LevelMark {level} /> {counts[level]} {LEVEL_COUNT[level][counts[level] === 1 ? 0 : 1]}</a>
        </li>
      {/each}
      {#if parked.size}
        <li><a href={sectionHref('programmi', 'accettati')}><LevelMark level="accepted" /> {parked.size} {plural(parked.size, 'accettato', 'accettati')}</a></li>
      {/if}
    </ul>
    {#if app.report}
      <p class="small muted">
        Ho controllato Windows e {programs.length} {plural(programs.length, 'programma', 'programmi')}: {inCatalog}
        {plural(inCatalog, 'è', 'sono')} nel catalogo delle vulnerabilità.
        {#if age >= 7}L'ultimo controllo è di {age} giorni fa: ripetilo per avere dati aggiornati.{/if}
      </p>
    {/if}
    {#if app.report?.problems.length}
      <div class="problems">
        <p><strong>Controllo incompleto</strong></p>
        <ul>
          {#each app.report.problems as problem (problem)}
            <li>{problem}</li>
          {/each}
        </ul>
      </div>
    {/if}
  {/if}
</section>

<style>
  .verdict {
    display: grid;
    gap: 18px;
    padding: 28px 28px 22px;
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    background: var(--card);
  }

  .intro {
    display: grid;
    gap: 12px;
    max-width: 900px;
  }

  .lead,
  .intro > .small {
    max-width: 70ch;
  }

  h2 {
    font-size: var(--size-xxl);
    font-weight: 750;
    line-height: 1.15;
    letter-spacing: -0.01em;
  }

  .lead {
    font-size: var(--size-l);
  }

  .small {
    font-size: var(--size-s);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .big {
    min-height: 48px;
    padding: 10px 22px;
    font-size: var(--size-l);
  }

  progress {
    width: 100%;
    height: 8px;
    border: 0;
    border-radius: 4px;
    background: var(--brand-soft);
    accent-color: var(--brand);
    appearance: none;
  }

  progress::-webkit-progress-bar {
    border-radius: 4px;
    background: var(--brand-soft);
  }

  progress::-webkit-progress-value {
    border-radius: 4px;
    background: var(--brand);
    transition: width 0.3s ease;
  }

  .steps {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-s);
  }

  .steps li {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
  }

  .step-label {
    min-width: 230px;
    font-weight: 650;
  }

  .step-state {
    color: var(--muted);
  }

  .steps .waiting .step-label {
    color: var(--muted);
    font-weight: 400;
  }

  .steps .failed .step-state {
    color: var(--alto);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: -6px 0 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-s);
  }

  .legend a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    color: var(--ink);
    text-decoration: none;
  }

  .legend a:hover {
    text-decoration: underline;
  }

  @media (pointer: coarse) {
    .legend a,
    summary {
      min-height: 44px;
    }

    summary {
      display: flex;
      align-items: center;
    }
  }

  .problems {
    display: grid;
    gap: 6px;
    padding: 12px 16px;
    border-radius: var(--radius-control);
    background: var(--warn-bg);
    font-size: var(--size-s);
  }

  .problems ul {
    margin: 0;
    padding-left: 18px;
  }

  pre {
    margin: 8px 0 0;
    padding: 10px 12px;
    border-radius: var(--radius-control);
    background: var(--bg);
    font-family: var(--mono);
    font-size: var(--size-s);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  summary {
    cursor: pointer;
  }

  @media (max-width: 640px) {
    .verdict {
      padding: 20px 16px 16px;
    }

    h2 {
      font-size: 26px;
    }

    .step-label {
      min-width: 0;
    }
  }
</style>
