<script lang="ts">
  // How many problems are open now, compared with the last day of checks
  // before, and the last twelve days of checks as a small line
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { dayText, plural } from '../lib/format.ts'
  import { sectionHref } from '../lib/router.svelte.ts'
  import { dailyPoints, isProblem, openProblems } from '../lib/timeline.ts'

  let { app }: { app: VedettaApp } = $props()

  const now = $derived(app.openItems.filter(item => isProblem(item.level)).length)
  const days = $derived.by(() => {
    // The point of the check on screen counts with today's accepted risks
    const list = dailyPoints(app.history.points).map(point => ({ at: point.at, value: openProblems(point) }))
    const last = list.at(-1)
    if (last && last.at === app.report?.checkedAt) last.value = now
    else if (app.report) list.push({ at: app.report.checkedAt, value: now })
    return list
  })
  const before = $derived(days.length > 1 ? days.at(-2) : undefined)
  const recent = $derived(days.slice(-12))

  const WORDS = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove']
  const delta = $derived.by(() => {
    if (!before) return 'Primo giorno di controlli: il confronto arriva con i prossimi.'
    const change = now - before.value
    const when = dayText(before.at)
    if (change === 0) return `Come il ${when}.`
    const size = Math.abs(change)
    const amount = size < WORDS.length ? WORDS[size] : String(size)
    const capital = amount.charAt(0).toUpperCase() + amount.slice(1)
    return change > 0 ? `${capital} in più rispetto al ${when}.` : `${capital} in meno rispetto al ${when}.`
  })

  // The small line: 120 × 36, the last value marked
  const W = 120
  const H = 36
  const PAD = 5
  const top = $derived(Math.max(1, ...recent.map(day => day.value)))
  const points = $derived(
    recent.map((day, i) => ({
      x: recent.length === 1 ? W / 2 : PAD + (i * (W - 2 * PAD)) / (recent.length - 1),
      y: H - PAD - (day.value / top) * (H - 2 * PAD)
    }))
  )
  const label = $derived(
    `Problemi aperti negli ultimi ${recent.length} ${plural(recent.length, 'giorno', 'giorni')} di controlli: ${recent.map(day => day.value).join(', ')}.`
  )
</script>

<section class="card tile" aria-labelledby="trend-title">
  <h2 id="trend-title">Problemi aperti</h2>
  <div class="figure">
    <p class="value">{now}</p>
    {#if recent.length > 1}
      <svg viewBox="0 0 {W} {H}" width={W} height={H} role="img" aria-label={label}>
        <polyline points={points.map(p => `${p.x},${p.y}`).join(' ')} />
        <circle cx={points.at(-1)?.x} cy={points.at(-1)?.y} r="4" />
      </svg>
    {/if}
  </div>
  <p class="delta">{delta}</p>
  <p class="small muted">Critici, alti e medi, senza i rischi accettati.</p>
  <p><a class="tap" href={sectionHref('storico')}>Storico dei controlli</a></p>
</section>

<style>
  h2 {
    font-size: var(--size-l);
  }

  .figure {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
  }

  /* Proportional figures: a lone big number looks loose with tabular ones */
  .value {
    font-size: 48px;
    font-weight: 750;
    line-height: 1;
  }

  polyline {
    fill: none;
    stroke: var(--control);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  circle {
    fill: var(--ink);
    stroke: var(--card);
    stroke-width: 2;
  }

  .small {
    font-size: var(--size-s);
  }
</style>
