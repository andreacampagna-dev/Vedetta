<script lang="ts">
  // The programs grouped by level, from the most urgent. Each row is a
  // button: it opens the details on the side (or above, in a narrow window).
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { LEVEL_HINT, LEVEL_WORD, longDate, today, withIds } from '../lib/format.ts'
  import type { Assessment } from '../lib/types.ts'
  import { groupItems, isAccepted } from '../lib/verdict.ts'
  import LevelMark from './LevelMark.svelte'

  let { app, onselect }: { app: VedettaApp; onselect: (item: Assessment) => void } = $props()

  let query = $state('')

  const day = today()
  const filtered = $derived.by(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return app.items
    return app.items.filter(item => {
      const text = `${item.name} ${item.publisher ?? ''} ${item.catalog?.label ?? ''}`.toLowerCase()
      return words.every(word => text.includes(word))
    })
  })
  const groups = $derived(groupItems(filtered, app.settings.accepted, day))

  // Installed version, and the one WinGet offers after the arrow. Python writes
  // an internal number in the registry, so the version read from the name is shown.
  function versions(item: Assessment): string {
    if (item.kind === 'os') return item.version ?? ''
    const installed = item.comparedVersion ?? item.version ?? 'versione non indicata'
    return item.update?.via === 'winget' && item.update.version ? `${installed} → ${item.update.version}` : installed
  }
</script>

<section class="list" aria-labelledby="list-title">
  <div class="tools">
    <h2 id="list-title">Programmi</h2>
    <label class="search">
      <span class="visually-hidden">Cerca un programma</span>
      <input class="field" type="search" placeholder="Cerca un programma" bind:value={query} />
    </label>
  </div>

  {#if groups.length === 0}
    <div class="empty">
      <p>Nessun programma corrisponde a «{query}».</p>
      <button type="button" class="button" onclick={() => (query = '')}>Cancella la ricerca</button>
    </div>
  {/if}

  {#each groups as group (group.level)}
    <section class="group" id="gruppo-{group.level}" aria-labelledby="titolo-{group.level}">
      <h3 id="titolo-{group.level}" class="group-title {group.level}">
        <LevelMark level={group.level} />
        <span class="word">{group.level === 'accepted' ? 'Rischi accettati' : LEVEL_WORD[group.level]}</span>
        <span class="count">{group.items.length}</span>
        <span class="hint">{group.level === 'accepted' ? 'esclusi dal verdetto fino alla scadenza' : LEVEL_HINT[group.level]}</span>
      </h3>
      <ul>
        {#each group.items as item (item.key)}
          {const parked = $derived(isAccepted(item, app.settings.accepted, day))}
          <li>
            <button
              type="button"
              class="row"
              aria-current={app.selectedKey === item.key ? 'true' : undefined}
              onclick={() => onselect(item)}
            >
              <span class="main">
                <span class="name">{item.name}</span>
                <span class="reason">
                  {#if app.upgrading === item.key}
                    Aggiornamento in corso…
                  {:else if item.pending}
                    In verifica…
                  {:else}
                    {#if parked}{LEVEL_WORD[item.level]}, accettato fino al {longDate(parked.until)}.{' '}{/if}
                    {#each withIds(item.reason) as part, i (i)}{#if part.id}<span class="id">{part.text}</span>{:else}{part.text}{/if}{/each}
                  {/if}
                </span>
              </span>
              <span class="versions mono">{versions(item)}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</section>

<style>
  .list {
    display: grid;
    gap: 20px;
    align-content: start;
    min-width: 0;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  h2 {
    font-size: var(--size-xl);
  }

  .search {
    flex: 0 1 320px;
  }

  .empty {
    display: grid;
    justify-items: start;
    gap: 12px;
    padding: 20px;
    border: 1px dashed var(--control);
    border-radius: var(--radius-panel);
  }

  .group {
    display: grid;
    gap: 6px;
    scroll-margin-top: 16px;
  }

  .group-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    font-size: var(--size-m);
  }

  .word {
    color: var(--c, var(--ink));
  }

  .count {
    font-variant-numeric: tabular-nums;
  }

  .hint {
    color: var(--muted);
    font-weight: 400;
    font-size: var(--size-s);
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
  .na,
  .accepted {
    --c: var(--na);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    background: var(--card);
    overflow: hidden;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 56px;
    padding: 10px 16px;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .row:hover {
    background: var(--brand-soft);
  }

  .row[aria-current='true'] {
    background: var(--brand-soft);
    box-shadow: inset 0 0 0 2px var(--brand);
  }

  .row:focus-visible {
    outline-offset: -4px;
  }

  .main {
    display: grid;
    min-width: 0;
  }

  .name {
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .reason {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    color: var(--muted);
    font-size: var(--size-s);
  }

  .id {
    white-space: nowrap;
  }

  .versions {
    color: var(--muted);
    font-size: var(--size-s);
    text-align: right;
    white-space: nowrap;
  }

  @media (max-width: 640px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
      gap: 4px;
    }

    .versions {
      text-align: left;
      white-space: normal;
      overflow-wrap: anywhere;
    }
  }
</style>
