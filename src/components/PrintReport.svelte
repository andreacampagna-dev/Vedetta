<script lang="ts">
  // The report as it is printed or saved to PDF: on screen it is hidden, the
  // print style sheet shows only this. Plain, black on white, every fact with its date.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { dateTime, dayText, LEVEL_COUNT, LEVEL_WORD, longDate, plural, today } from '../lib/format.ts'
  import { summarizePatches } from '../lib/patches.ts'
  import { compareUrgency } from '../lib/risk.ts'
  import { isProblem, itemLabel } from '../lib/timeline.ts'
  import { LEVELS } from '../lib/types.ts'
  import { countLevels, isAccepted, verdict } from '../lib/verdict.ts'

  let { app }: { app: VedettaApp } = $props()

  const report = $derived(app.report)
  const day = today()
  const open = $derived(app.openItems)
  const result = $derived(verdict(open))
  const counts = $derived(countLevels(open))
  const parked = $derived((report?.items ?? []).filter(item => isAccepted(item, app.settings.accepted, day)))
  const problems = $derived(open.filter(item => isProblem(item.level) || item.level === 'basso').toSorted(compareUrgency))
  const others = $derived(open.filter(item => !isProblem(item.level) && item.level !== 'basso'))
  const os = $derived(app.osItem)
  const patches = $derived(report?.patches ? summarizePatches(report.patches) : null)

  // A branch without support needs a newer branch, even if a fix exists in the old one
  function todo(item: (typeof problems)[number]): string {
    if (item.update?.via === 'windows-update') return item.fixedIn ? `Windows Update, fino alla build ${item.fixedIn}` : 'Windows Update'
    if (item.eol?.isEol) return item.update?.version ? `Aggiornare alla ${item.update.version}, poi a una versione supportata` : 'Passare a una versione supportata'
    if (item.update?.version) return `Aggiornare alla ${item.update.version}`
    if (item.fixedIn) return `Versione ${item.fixedIn} o successiva`
    return ''
  }
</script>

{#if report}
  <article class="print-only report">
    <header>
      <h1>Rapporto di Vedetta</h1>
      <p>
        Controllo del {dateTime(report.checkedAt)}{report.mode === 'demo'
          ? ', modalità prova: il PC è inventato'
          : ''}. Stampato il {longDate(day)}.
      </p>
    </header>

    <section>
      <h2>{result.title}</h2>
      <p>{result.detail}</p>
      <p>
        {LEVELS.filter(level => counts[level] > 0)
          .map(level => `${counts[level]} ${LEVEL_COUNT[level][counts[level] === 1 ? 0 : 1]}`)
          .join(', ')}{parked.length ? `, ${parked.length} ${plural(parked.length, 'rischio accettato', 'rischi accettati')}` : ''}.
      </p>
    </section>

    {#if os}
      <section>
        <h2>Windows</h2>
        <p>{os.name}, versione {os.comparedVersion ?? 'sconosciuta'}: {LEVEL_WORD[os.level].toLowerCase()}. {os.reason}</p>
        {#if os.eol?.eolFrom}<p>Supporto {os.eol.isEol ? 'finito il' : 'fino al'} {longDate(os.eol.eolFrom)}.</p>{/if}
        {#if patches}
          <p>
            Ultimo aggiornamento di sicurezza: {patches.lastSecurity
              ? `${dayText(patches.lastSecurity.date)}${patches.lastSecurity.kb ? ` (${patches.lastSecurity.kb})` : ''}`
              : 'nessuno nella cronologia'}.
          </p>
          {#each patches.failing as fail (fail.key)}
            <p>
              Non installato: {fail.kb ?? fail.title}, {fail.attempts} {plural(fail.attempts, 'tentativo', 'tentativi')}, l'ultimo il
              {dayText(fail.last.date)}{fail.last.code ? ` (codice ${fail.last.code})` : ''}.
            </p>
          {/each}
        {/if}
      </section>
    {/if}

    <section>
      <h2>Da sistemare</h2>
      {#if problems.length === 0}
        <p>Niente da segnalare.</p>
      {:else}
        <table>
          <thead><tr><th>Livello</th><th>Programma</th><th>Versione</th><th>Motivo</th><th>Cosa fare</th></tr></thead>
          <tbody>
            {#each problems as item (item.key)}
              <tr>
                <td>{LEVEL_WORD[item.level]}</td>
                <td>{itemLabel(item)}</td>
                <td class="mono">{item.kind === 'os' ? item.comparedVersion : (item.comparedVersion ?? item.version ?? '')}</td>
                <td>{item.reason}</td>
                <td>{todo(item)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>

    {#if parked.length}
      <section>
        <h2>Rischi accettati</h2>
        <ul>
          {#each parked as item (item.key)}
            {const risk = $derived(isAccepted(item, app.settings.accepted, day))}
            <li>{itemLabel(item)} ({LEVEL_WORD[item.level].toLowerCase()}), fino al {longDate(risk?.until)}{risk?.note ? `: ${risk.note}` : ''}.</li>
          {/each}
        </ul>
      </section>
    {/if}

    <section>
      <h2>Gli altri programmi</h2>
      <p>{others.map(item => `${itemLabel(item)} (${LEVEL_WORD[item.level].toLowerCase()})`).join(', ')}.</p>
    </section>

    {#if report.problems.length}
      <section>
        <h2>Controllo incompleto</h2>
        <ul>
          {#each report.problems as problem (problem)}<li>{problem}</li>{/each}
        </ul>
      </section>
    {/if}

    <footer>
      <p>
        Fonti: catalogo KEV della CISA{report.kev ? ` (versione ${report.kev.catalogVersion})` : ''}, NVD del NIST, EPSS di
        FIRST{report.epssDate ? ` (dati del ${longDate(report.epssDate)})` : ''}, endoflife.date, WinGet e Windows Update.
        Rapporto creato da Vedetta {app.platform?.appVersion ?? ''}.
      </p>
    </footer>
  </article>
{/if}

<style>
  .report {
    font-size: 10.5pt;
    line-height: 1.4;
  }

  header,
  section {
    margin-bottom: 14pt;
  }

  h1 {
    font-size: 18pt;
  }

  h2 {
    margin-bottom: 4pt;
    font-size: 13pt;
  }

  p + p {
    margin-top: 3pt;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 4pt 6pt;
    border-bottom: 0.5pt solid #9aa9a6;
    text-align: left;
    vertical-align: top;
  }

  tr {
    break-inside: avoid;
  }

  ul {
    margin: 0;
    padding-left: 14pt;
  }

  footer {
    padding-top: 8pt;
    border-top: 0.5pt solid #9aa9a6;
    font-size: 9pt;
  }
</style>
