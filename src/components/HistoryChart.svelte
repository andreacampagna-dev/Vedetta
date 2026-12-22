<script lang="ts">
  // The horizon over time. One column per day of checks: as tall as the open
  // problems, the critical ones solid at the foot, alti and medi as a warm wash
  // on top. Under the line, the mark of that day's verdict (same height and
  // color as everywhere else in the app). Hover or the arrow keys read a day;
  // the table below the chart has every number.
  import { dayText, LEVEL_COUNT, LEVEL_WORD, plural, shortDay } from '../lib/format.ts'
  import type { HistoryPoint } from '../lib/history.ts'
  import { openProblems } from '../lib/timeline.ts'
  import type { Level } from '../lib/types.ts'
  import { LEVELS } from '../lib/types.ts'
  import LevelMark from './LevelMark.svelte'

  let { points, weekly = false }: { points: HistoryPoint[]; weekly?: boolean } = $props()

  let width = $state(640)
  let active = $state(-1)
  let hovering = $state(false)
  let focused = $state(false)

  const PROBLEM_LEVELS = ['critico', 'alto', 'medio'] as const
  const TIP = 220
  const TOP = 22
  const HEIGHT = 180
  const LEFT = 64
  const RIGHT = 12
  const BASE = TOP + HEIGHT
  // The verdict marks sit in a row under the line, then the dates
  const STRIP = BASE + 30
  const DATES = BASE + 50
  const TOTAL = BASE + 60
  const GAP = 2

  // Height of the verdict mark, as in LevelMark: the taller, the more urgent
  const MARK: Record<Level, number> = { critico: 18, alto: 14, medio: 11, basso: 8, ok: 5, na: 8 }

  const values = $derived(points.map(openProblems))
  const plotW = $derived(Math.max(120, width - LEFT - RIGHT))
  const slot = $derived(plotW / Math.max(1, points.length))
  const barW = $derived(Math.max(2, Math.min(24, slot * 0.6)))

  // Clean integer ticks, at most five
  const ticks = $derived.by(() => {
    const max = Math.max(1, ...values)
    const step = [1, 2, 5, 10, 20, 50, 100].find(s => max / s <= 4) ?? Math.ceil(max / 4)
    const top = Math.ceil(max / step) * step
    return Array.from({ length: top / step + 1 }, (_, i) => i * step)
  })
  const ceiling = $derived(ticks.at(-1) ?? 1)
  const y = (value: number) => BASE - (value / ceiling) * HEIGHT
  const cx = (i: number) => LEFT + slot * (i + 0.5)

  // A block from `bottom` up to `top`; only the block at the end of the
  // column gets the 4px rounded corners, the foot stays square
  function block(i: number, bottom: number, top: number, rounded: boolean): string {
    const x = cx(i) - barW / 2
    const r = rounded ? Math.min(4, barW / 2, bottom - top) : 0
    return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + barW - r}Q${x + barW},${top} ${x + barW},${top + r}V${bottom}Z`
  }

  const columns = $derived(
    points.map((point, i) => {
      const critical = point.counts.critico
      const others = point.counts.alto + point.counts.medio
      // A day with no open problems keeps a stub, so the check is still seen
      if (critical + others === 0) return { critical: null, others: null, empty: block(i, BASE, BASE - 3, true) }
      const topCritical = y(critical)
      // The wash starts 2px above the solid part: that gap in the surface color separates them
      const othersFoot = critical > 0 ? topCritical - GAP : BASE
      return {
        critical: critical > 0 ? block(i, BASE, topCritical, others === 0) : null,
        others: others > 0 ? block(i, othersFoot, Math.min(y(critical + others), othersFoot - 2), true) : null,
        empty: null
      }
    })
  )

  // Date labels that do not collide: about one every 64 pixels, the last always
  const labelled = $derived.by(() => {
    const every = Math.max(1, Math.ceil(64 / slot))
    const last = points.length - 1
    return new Set(points.map((_, i) => i).filter(i => i === last || (i % every === 0 && last - i >= every)))
  })
  // The verdict marks only while they fit side by side
  const marks = $derived(slot >= 8)

  const verdictsShown = $derived(LEVELS.filter(level => points.some(point => point.level === level)) as Level[])

  function describe(point: HistoryPoint): string {
    const n = openProblems(point)
    const parts = PROBLEM_LEVELS.filter(level => point.counts[level] > 0).map(
      level => `${point.counts[level]} ${LEVEL_COUNT[level][point.counts[level] === 1 ? 0 : 1]}`
    )
    const day = weekly ? `Settimana fino al ${dayText(point.at)}` : dayText(point.at)
    return `${day}: ${n} ${plural(n, 'problema aperto', 'problemi aperti')}${parts.length ? ` (${parts.join(', ')})` : ''}. Verdetto ${LEVEL_WORD[point.level].toLowerCase()}.`
  }

  const shown = $derived(active >= 0 && active < points.length && (hovering || focused) ? active : -1)

  function pointerMove(event: PointerEvent) {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect()
    const index = Math.floor((event.clientX - box.left - LEFT) / slot)
    hovering = true
    active = Math.min(points.length - 1, Math.max(0, index))
  }

  // The tooltip sits beside the day it reads, on the side with more room, inside the chart
  const tipLeft = $derived.by(() => {
    if (shown < 0) return 0
    const x = cx(shown)
    const left = x > width / 2 ? x - 14 - TIP : x + 14
    return Math.min(Math.max(0, left), Math.max(0, width - TIP))
  })
  const summary = $derived.by(() => {
    const last = points.at(-1)
    if (!last) return ''
    const span = `dal ${dayText(points[0].at)} al ${dayText(last.at)}`
    return `Problemi aperti ${weekly ? 'per settimana' : 'per giorno di controllo'}, ${span}. L'ultimo giorno: ${values.at(-1)}, di cui ${last.counts.critico} critici.`
  })
</script>

<div class="chart">
  <ul class="legend" aria-label="Legenda">
    <li><span class="swatch critical"></span> Critici</li>
    <li><span class="swatch others"></span> Alti e medi</li>
  </ul>

  <div class="plot" bind:clientWidth={width}>
    <svg
      {width}
      height={TOTAL}
      role="img"
      aria-label={summary}
      onpointermove={pointerMove}
      onpointerdown={pointerMove}
      onpointerleave={() => (hovering = false)}
    >
      {#each ticks as tick (tick)}
        <line class="grid" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
        <text class="tick" x={LEFT - 8} y={y(tick)} dy="0.32em" text-anchor="end">{tick}</text>
      {/each}

      {#each columns as column, i (points[i].at)}
        <g class={{ lit: i === shown }}>
          {#if column.critical}<path class="critical" d={column.critical} />{/if}
          {#if column.others}<path class="others" d={column.others} />{/if}
          {#if column.empty}<path class="empty" d={column.empty} />{/if}
        </g>
      {/each}

      <!-- The baseline is the line of the horizon -->
      <line class="horizon" x1={LEFT} x2={width - RIGHT} y1={BASE + 1.5} y2={BASE + 1.5} />

      {#if marks}
        <text class="tick" x={LEFT - 8} y={STRIP - 4} text-anchor="end">Verdetto</text>
        {#each points as point, i (point.at)}
          <rect class={['mark', point.level]} x={cx(i) - 2.5} y={STRIP - MARK[point.level]} width="5" height={MARK[point.level]} rx="2" />
        {/each}
      {/if}

      {#each points as point, i (point.at)}
        {#if labelled.has(i)}
          <text class="tick" x={cx(i)} y={DATES} text-anchor={i === points.length - 1 && points.length > 1 ? 'end' : 'middle'}>{shortDay(point.at)}</text>
        {/if}
      {/each}

      {#if values.length}
        <text class="value" x={cx(values.length - 1)} y={y(values.at(-1) ?? 0) - 7} text-anchor="middle">{values.at(-1)}</text>
      {/if}
      {#if shown >= 0}
        <line class="cursor" x1={cx(shown)} x2={cx(shown)} y1={TOP - 6} y2={BASE} />
      {/if}
    </svg>

    {#if shown >= 0}
      {const point = $derived(points[shown])}
      <div class="tip" style:left="{tipLeft}px" aria-hidden="true">
        <p class="when">{weekly ? `Settimana fino al ${dayText(point.at)}` : dayText(point.at)}</p>
        <p class="total"><strong>{values[shown]}</strong> {plural(values[shown], 'problema aperto', 'problemi aperti')}</p>
        {#each PROBLEM_LEVELS as level (level)}
          {#if point.counts[level] > 0}
            <p class="part"><LevelMark {level} /> {point.counts[level]} {LEVEL_COUNT[level][point.counts[level] === 1 ? 0 : 1]}</p>
          {/if}
        {/each}
        <p class="verdict"><LevelMark level={point.level} /> {point.title}</p>
      </div>
    {/if}

    <!-- The keyboard way into the chart: a slider over the days, announced in words -->
    <input
      class="visually-hidden"
      type="range"
      min="0"
      max={Math.max(0, points.length - 1)}
      step="1"
      bind:value={active}
      aria-label="Giorno del grafico"
      aria-valuetext={active >= 0 && points[active] ? describe(points[active]) : 'Usa le frecce per leggere i giorni'}
      onfocus={() => {
        focused = true
        if (active < 0) active = points.length - 1
      }}
      onblur={() => (focused = false)}
    />
  </div>

  {#if marks}
    <p class="small muted verdicts">
      <span>Sotto la linea, il verdetto del giorno:</span>
      {#each verdictsShown as level (level)}<span class="verdict-key"><LevelMark {level} /> {LEVEL_WORD[level].toLowerCase()}</span>{/each}
    </p>
  {/if}

  <details class="table">
    <summary>I numeri del grafico in tabella</summary>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{weekly ? 'Settimana fino al' : 'Giorno'}</th>
            <th scope="col">Critici</th>
            <th scope="col">Alti</th>
            <th scope="col">Medi</th>
            <th scope="col">Verdetto</th>
          </tr>
        </thead>
        <tbody>
          {#each points as point (point.at)}
            <tr>
              <th scope="row">{dayText(point.at)}</th>
              <td>{point.counts.critico}</td>
              <td>{point.counts.alto}</td>
              <td>{point.counts.medio}</td>
              <td>{point.title}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>
</div>

<style>
  .chart {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .plot {
    position: relative;
    width: 100%;
    border-radius: var(--radius-control);
  }

  /* The slider is invisible: the chart itself shows the focus */
  .plot:has(input:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 4px;
  }

  svg {
    display: block;
    overflow: visible;
    touch-action: pan-y;
  }

  .grid {
    stroke: var(--line);
    stroke-width: 1;
  }

  .horizon {
    stroke: var(--horizon);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .cursor {
    stroke: var(--muted);
    stroke-width: 1;
  }

  .tick {
    fill: var(--muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .value {
    fill: var(--ink);
    font-size: var(--size-s);
    font-weight: 650;
  }

  .critical {
    fill: var(--chart-critico);
  }

  .others {
    fill: var(--chart-altri);
  }

  .empty {
    fill: var(--control);
  }

  /* The day being read lifts a little */
  .lit path {
    filter: brightness(1.12);
  }

  .mark {
    fill: var(--c);
  }

  /* Not assessable: the dashed outline, as on the horizon */
  .mark.na {
    fill: none;
    stroke: var(--na);
    stroke-width: 1.5;
    stroke-dasharray: 2 2;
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

  .tip {
    position: absolute;
    top: 8px;
    z-index: 2;
    display: grid;
    gap: 2px;
    width: 220px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius-control);
    background: var(--card);
    box-shadow: var(--shadow);
    font-size: var(--size-s);
    pointer-events: none;
  }

  .when {
    color: var(--muted);
  }

  .total strong {
    font-size: var(--size-l);
  }

  .part,
  .verdict {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .verdict {
    align-items: flex-start;
    margin-top: 4px;
    color: var(--muted);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-s);
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .swatch {
    width: 12px;
    height: 12px;
    border-radius: 3px;
  }

  .swatch.critical {
    background: var(--chart-critico);
  }

  .swatch.others {
    background: var(--chart-altri);
  }

  .small {
    font-size: var(--size-s);
  }

  .verdicts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
  }

  .verdict-key {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  summary {
    cursor: pointer;
    font-size: var(--size-s);
  }

  /* A narrow window scrolls the table, not the page */
  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    margin-top: 10px;
    border-collapse: collapse;
    font-size: var(--size-s);
  }

  th,
  td {
    padding: 6px 8px;
    border-bottom: 1px solid var(--line);
    text-align: left;
  }

  td:nth-child(2),
  td:nth-child(3),
  td:nth-child(4) {
    font-variant-numeric: tabular-nums;
  }

  thead th {
    color: var(--muted);
    font-weight: 650;
  }

  tbody th {
    font-weight: 400;
    white-space: nowrap;
  }

  @media (pointer: coarse) {
    summary {
      display: flex;
      align-items: center;
      min-height: 44px;
    }
  }
</style>
