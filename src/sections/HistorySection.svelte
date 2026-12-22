<script lang="ts">
  // Storico: how the open problems moved check after check, and what changed.
  // The period chosen at the top applies to the chart and to the events.
  import EventList from '../components/EventList.svelte'
  import HistoryChart from '../components/HistoryChart.svelte'
  import SectionHeader from '../components/SectionHeader.svelte'
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { dayText, plural } from '../lib/format.ts'
  import type { HistoryPoint } from '../lib/history.ts'
  import { dailyPoints } from '../lib/timeline.ts'

  let { app }: { app: VedettaApp } = $props()

  type Period = 'mese' | 'trimestre' | 'tutto'
  const PERIODS: { id: Period; word: string; days: number }[] = [
    { id: 'mese', word: 'Ultimo mese', days: 31 },
    { id: 'trimestre', word: 'Ultimi 3 mesi', days: 92 },
    { id: 'tutto', word: 'Tutto', days: Infinity }
  ]
  let period = $state<Period>('trimestre')

  const since = $derived(Date.now() - (PERIODS.find(p => p.id === period)?.days ?? Infinity) * 86_400_000)
  const points = $derived(app.history.points.filter(point => Date.parse(point.at) >= since))
  const events = $derived(app.history.events.filter(event => Date.parse(event.at) >= since))
  const daily = $derived(dailyPoints(points))

  // Past about 120 days one bar per day would be too thin: one per week then
  const weekly = $derived(daily.length > 120)
  const bars = $derived.by((): HistoryPoint[] => {
    if (!weekly) return daily
    const weeks = new Map<string, HistoryPoint>()
    for (const point of daily) {
      const date = new Date(point.at)
      const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7))
      weeks.set(monday.toDateString(), point)
    }
    return [...weeks.values()]
  })

  const checks = $derived(app.history.points.length)
  const first = $derived(app.history.points[0]?.at ?? null)
  const demo = $derived(app.platform?.runtime === 'browser')
</script>

<SectionHeader
  title="Storico"
  sub={checks ? `${checks} ${plural(checks, 'controllo', 'controlli')} dal ${dayText(first)}` : ''}
/>

{#if demo && checks}
  <p class="note">
    Storico di prova: i controlli prima di oggi sono inventati come il PC, ma seguono i dati reali copiati per la demo (per
    esempio Chrome diventa critico il 12 novembre, quando la sua CVE entra nel catalogo KEV).
  </p>
{/if}

{#if checks === 0}
  <div class="card empty">
    <p>Lo storico comincia con il primo controllo: da lì Vedetta tiene il verdetto di ogni controllo e cosa è cambiato.</p>
    {#if app.phase === 'idle'}
      <button type="button" class="button primary" onclick={() => app.check()}>Controlla il PC</button>
    {/if}
  </div>
{:else}
  <fieldset class="chips">
    <legend class="visually-hidden">Periodo</legend>
    {#each PERIODS as option (option.id)}
      <label class="chip">
        <input type="radio" name="periodo" value={option.id} bind:group={period} />
        {option.word}
      </label>
    {/each}
  </fieldset>

  <section class="card" aria-labelledby="chart-title">
    <div class="titles">
      <h2 id="chart-title">Problemi aperti dopo ogni controllo</h2>
      <p class="small muted">
        {weekly ? 'Una barra per settimana' : 'Una barra per giorno di controllo'}: in basso i problemi critici, sopra gli alti e
        i medi. I rischi accettati non contano.
      </p>
    </div>
    {#if bars.length}
      <HistoryChart points={bars} {weekly} />
    {:else}
      <p class="muted">Nessun controllo nel periodo scelto.</p>
    {/if}
  </section>

  <section class="card" aria-labelledby="events-title">
    <h2 id="events-title">Cosa è cambiato</h2>
    <EventList {events} />
  </section>
{/if}

<style>
  .note {
    max-width: 110ch;
    padding: 10px 14px;
    border-radius: var(--radius-control);
    background: var(--brand-soft);
    font-size: var(--size-s);
  }

  .empty {
    justify-items: start;
  }

  .titles {
    display: grid;
    gap: 4px;
  }

  h2 {
    font-size: var(--size-l);
  }

  .small {
    font-size: var(--size-s);
  }

</style>
