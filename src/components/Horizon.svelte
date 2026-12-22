<script lang="ts">
  // The identity motif: one mast per program on the line of the horizon,
  // Windows first and then in alphabetical order. The taller and warmer the
  // mast, the more urgent the program; a small light marks the most urgent.
  // It is a picture: the list below is where things are chosen.
  import { LEVEL_WORD } from '../lib/format.ts'
  import type { Assessment, Level } from '../lib/types.ts'
  import { LEVELS } from '../lib/types.ts'
  import { horizonOrder, mostUrgent } from '../lib/verdict.ts'

  let { items, parked = new Set<string>() }: { items: Assessment[]; parked?: Set<string> } = $props()

  const ordered = $derived(horizonOrder(items))
  const beacon = $derived(mostUrgent(items.filter(item => !parked.has(item.key)))?.key ?? null)
  const gap = $derived(ordered.length > 90 ? 1 : ordered.length > 45 ? 2 : 4)

  const label = $derived.by(() => {
    const open = items.filter(item => !parked.has(item.key) && !item.pending)
    const parts = LEVELS.map(level => [level, open.filter(item => item.level === level).length] as [Level, number])
      .filter(([, n]) => n > 0)
      .map(([level, n]) => `${LEVEL_WORD[level].toLowerCase()} ${n}`)
    const waiting = items.filter(item => item.pending).length
    return `Orizzonte di ${items.length} elementi: ${parts.join(', ') || 'nessun risultato ancora'}${waiting ? `, ${waiting} in verifica` : ''}.`
  })
</script>

<div class="horizon" role="img" aria-label={label}>
  <div class="sky" style:gap="{gap}px">
    {#each ordered as item (item.key)}
      <span class="slot">
        <span
          class={['mast', item.level, { pending: item.pending, parked: parked.has(item.key), beacon: item.key === beacon }]}
        ></span>
      </span>
    {/each}
  </div>
  <div class="line"></div>
  <div class="sea" style:gap="{gap}px">
    {#each ordered as item (item.key)}
      <span class="slot">
        <span class={['mast', item.level, { pending: item.pending, parked: parked.has(item.key) }]}></span>
      </span>
    {/each}
  </div>
</div>

<style>
  .horizon {
    --sky: 72px;
    --sea: 22px;
    width: 100%;
  }

  .sky,
  .sea {
    display: flex;
    align-items: flex-end;
    padding: 0 6px;
  }

  /* The top padding leaves room for the light above the tallest mast */
  .sky {
    height: calc(var(--sky) + 16px);
    padding-top: 16px;
  }

  .sea {
    align-items: flex-start;
    height: var(--sea);
    opacity: 0.35;
  }

  /* Slots share the whole width, so the masts spread along the horizon */
  .slot {
    position: relative;
    display: flex;
    flex: 1 1 0;
    justify-content: center;
    align-items: inherit;
    height: 100%;
    min-width: 2px;
  }

  .mast {
    position: relative;
    width: min(100%, 7px);
    border-radius: 2px 2px 0 0;
    background: var(--c);
    height: var(--h);
  }

  .sea .mast {
    border-radius: 0 0 2px 2px;
    height: calc(var(--h) * 0.3);
  }

  .line {
    height: 3px;
    border-radius: 2px;
    background: var(--horizon);
  }

  .critico {
    --c: var(--critico);
    --h: 100%;
  }
  .alto {
    --c: var(--alto);
    --h: 76%;
  }
  .medio {
    --c: var(--medio);
    --h: 56%;
  }
  .basso {
    --c: var(--basso);
    --h: 38%;
  }
  .ok {
    --c: var(--ok);
    --h: 20%;
  }
  .na {
    --h: 20%;
    background: transparent;
    border: 1.5px dashed var(--na);
  }

  .pending {
    --h: 12%;
    background: transparent;
    border: 1.5px dashed var(--na);
  }

  .sea .na,
  .sea .pending {
    border-top: 0;
  }

  .parked {
    opacity: 0.3;
  }

  /* The light on top of the most urgent mast: the only warm accent of the window */
  .beacon::before {
    content: '';
    position: absolute;
    left: 50%;
    top: -14px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--beacon);
    box-shadow: 0 0 0 1px rgb(18 46 54 / 0.45);
    transform: translateX(-50%);
  }
</style>
