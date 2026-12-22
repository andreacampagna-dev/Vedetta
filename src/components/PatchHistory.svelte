<script lang="ts">
  // The updates Windows installed (and those that failed), as Windows Update
  // keeps them: a block per month, filtered by kind, security first
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { dayText, plural, shortDay } from '../lib/format.ts'
  import { byMonth, KEEP_ANTIVIRUS, summarizePatches, supportUrl } from '../lib/patches.ts'
  import type { PatchEntry, PatchKind } from '../lib/types.ts'
  import { PATCH_KINDS } from '../lib/types.ts'

  let { app }: { app: VedettaApp } = $props()

  const patches = $derived(app.report?.patches ?? null)
  const summary = $derived(patches ? summarizePatches(patches) : null)
  const step = $derived(app.steps.find(s => s.id === 'patches'))

  let kind = $state<PatchKind | 'tutti'>('sicurezza')
  let onlyFailed = $state(false)

  const failed = (entry: PatchEntry) => entry.outcome === 'non-riuscito' || entry.outcome === 'interrotto'
  const shown = $derived(
    (patches?.entries ?? []).filter(entry => (kind === 'tutti' || entry.kind === kind) && (!onlyFailed || failed(entry)))
  )
  const months = $derived(byMonth(shown))
  const antivirusCut = $derived(patches ? patches.total > patches.entries.length && summary?.counts.antivirus === KEEP_ANTIVIRUS : false)

  const OPTIONS: (PatchKind | 'tutti')[] = [...PATCH_KINDS, 'tutti']

  const KIND_WORD: Record<PatchKind | 'tutti', string> = {
    sicurezza: 'Sicurezza',
    antivirus: 'Antivirus',
    driver: 'Driver',
    altro: 'Altri',
    tutti: 'Tutti'
  }

  const OUTCOME_WORD = {
    installato: 'Installato',
    'con-errori': 'Installato con errori',
    'non-riuscito': 'Non riuscito',
    interrotto: 'Interrotto',
    'in-corso': 'In corso',
    'non-avviato': 'Non avviato'
  } as const

  const outcome = (entry: PatchEntry) => (entry.removal ? (failed(entry) ? 'Disinstallazione non riuscita' : 'Disinstallato') : OUTCOME_WORD[entry.outcome])
</script>

<section class="card patches" aria-labelledby="patches-title">
  <h2 id="patches-title">Aggiornamenti installati</h2>

  {#if !patches}
    {#if app.phase === 'running' && step?.state !== 'failed'}
      <p class="muted" aria-live="polite">Lettura della cronologia di Windows Update in corso…</p>
    {:else if !app.report}
      <p>La cronologia di Windows Update si legge con il primo controllo del PC.</p>
    {:else}
      <p>La cronologia di Windows Update non è stata letta in questo controllo.</p>
      <p class="small muted">Succede se Windows Update non ha risposto, o se il controllo è stato fatto con Vedetta 1.0. Ripeti il controllo per vederla.</p>
    {/if}
  {:else}
    {#if summary}
      <dl class="facts">
        <div>
          <dt>Ultimo aggiornamento di sicurezza</dt>
          <dd>
            {#if summary.lastSecurity}
              {dayText(summary.lastSecurity.date)}{#if summary.lastSecurity.kb}, <span class="mono">{summary.lastSecurity.kb}</span>{/if}
            {:else}
              nessuno nella cronologia
            {/if}
          </dd>
        </div>
        {#if summary.lastAntivirus}
          <div>
            <dt>Antivirus e strumento antimalware</dt>
            <dd>aggiornati il {dayText(summary.lastAntivirus.date)}</dd>
          </div>
        {/if}
      </dl>
    {/if}

    {#if summary?.failing.length}
      <div class="warn">
        {#each summary.failing as fail (fail.key)}
          <p>
            <strong>{fail.kb ?? fail.title} non si è installato:</strong>
            {fail.attempts} {plural(fail.attempts, 'tentativo', 'tentativi')}, l'ultimo il {dayText(fail.last.date)}{fail.last.code ? `, codice ${fail.last.code}` : ''}.
            {#if fail.kb}<a class="tap" href={supportUrl(fail.kb)} target="_blank" rel="noreferrer">Note di Microsoft su {fail.kb}</a>{/if}
          </p>
        {/each}
        <p class="small">Riprova da Windows Update: le note di Microsoft elencano i problemi noti di ogni aggiornamento.</p>
      </div>
    {/if}

    {#if patches.source === 'hotfix'}
      <p class="note small">
        Windows Update non ha risposto{patches.note ? ` (${patches.note})` : ''}: l'elenco viene da Get-HotFix, che conosce solo gli
        aggiornamenti installati dei componenti di Windows, senza antivirus né tentativi falliti.
      </p>
    {/if}

    <div class="filters">
      <fieldset class="chips">
        <legend class="visually-hidden">Tipo di aggiornamento</legend>
        {#each OPTIONS as option (option)}
          {const count = $derived(option === 'tutti' ? (patches?.entries.length ?? 0) : (summary?.counts[option] ?? 0))}
          {#if count > 0 || option === kind || option === 'tutti'}
            <label class="chip">
              <input type="radio" name="tipo-aggiornamento" value={option} bind:group={kind} />
              {KIND_WORD[option]} <span class="n">{count}</span>
            </label>
          {/if}
        {/each}
      </fieldset>
      <label class="only">
        <input type="checkbox" bind:checked={onlyFailed} />
        Solo quelli non riusciti
      </label>
    </div>

    {#if months.length === 0}
      <p class="muted">
        {onlyFailed ? 'Nessun aggiornamento non riuscito di questo tipo.' : 'Nessun aggiornamento di questo tipo nella cronologia.'}
      </p>
    {:else}
      {#each months as month (month.key)}
        <section class="month" aria-label={month.label}>
          <h3>{month.label}</h3>
          <ul>
            {#each month.entries as entry, i (`${month.key}-${i}`)}
              <li>
                <span class="day">{entry.date ? shortDay(entry.date) : ''}</span>
                <span class="what">
                  <span class="title">{entry.title}</span>
                  <span class="meta">
                    <span class={['outcome', { bad: failed(entry) }]}>{outcome(entry)}</span>{#if entry.code}<span class="mono"> {entry.code}</span>{/if}
                  </span>
                </span>
                {#if entry.kb}
                  <a class="kb mono tap" href={supportUrl(entry.kb)} target="_blank" rel="noreferrer" aria-label="Note di Microsoft su {entry.kb}">{entry.kb}</a>
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    {/if}

    {#if antivirusCut}
      <p class="small muted">Delle definizioni dell'antivirus restano le {KEEP_ANTIVIRUS} più recenti: Windows ne scarica più di una al giorno.</p>
    {/if}
  {/if}
</section>

<style>
  .patches {
    align-content: start;
  }

  h2 {
    font-size: var(--size-l);
  }

  h3 {
    font-size: var(--size-m);
  }

  h3::first-letter {
    text-transform: uppercase;
  }

  .small {
    font-size: var(--size-s);
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 32px;
    margin: 0;
  }

  .facts div {
    display: grid;
  }

  dt {
    color: var(--muted);
    font-size: var(--size-s);
  }

  dd {
    margin: 0;
    font-size: var(--size-l);
  }

  .warn {
    display: grid;
    gap: 6px;
    padding: 12px 16px;
    border-radius: var(--radius-control);
    background: var(--warn-bg);
  }

  .note {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--brand-soft);
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 20px;
  }

  .only {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    font-size: var(--size-s);
    cursor: pointer;
  }

  .only input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--brand);
  }

  .month {
    display: grid;
    gap: 6px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
  }

  li {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 2px 12px;
    padding: 10px 14px;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  .day {
    color: var(--muted);
    font-size: var(--size-s);
    font-variant-numeric: tabular-nums;
  }

  .what {
    display: grid;
    min-width: 0;
  }

  .title {
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--muted);
    font-size: var(--size-s);
  }

  .outcome.bad {
    padding: 1px 6px;
    border-radius: var(--radius-tag);
    background: var(--warn-bg);
    color: var(--ink);
    font-weight: 650;
  }

  .kb {
    font-size: var(--size-s);
  }

  @media (pointer: coarse) {
    .only {
      min-height: 44px;
    }
  }

  @media (max-width: 560px) {
    li {
      grid-template-columns: 48px minmax(0, 1fr);
    }

    .kb {
      grid-column: 2;
    }
  }
</style>
