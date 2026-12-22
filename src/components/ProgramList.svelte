<script lang="ts">
  // The programs grouped by level, from the most urgent. Each row is a
  // button: it opens the details on the side (or above, in a narrow window).
  // The level links above the list are addresses (#programmi/critico), so the
  // legend of the Panoramica leads to the same filtered list.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { LEVEL_COUNT, LEVEL_HINT, LEVEL_WORD, longDate, plural, today, withIds } from '../lib/format.ts'
  import { sectionHref, type ListFilter } from '../lib/router.svelte.ts'
  import type { Assessment } from '../lib/types.ts'
  import { LEVELS } from '../lib/types.ts'
  import { groupItems, isAccepted } from '../lib/verdict.ts'
  import LevelMark from './LevelMark.svelte'

  let { app, filter, onselect }: { app: VedettaApp; filter: ListFilter; onselect: (item: Assessment) => void } = $props()

  let query = $state('')
  let order = $state<'urgenza' | 'nome'>('urgenza')

  const day = today()
  const collator = new Intl.Collator('it-IT', { sensitivity: 'base', numeric: true })

  const searched = $derived.by(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return app.items
    return app.items.filter(item => {
      const text = `${item.name} ${item.publisher ?? ''} ${item.catalog?.label ?? ''}`.toLowerCase()
      return words.every(word => text.includes(word))
    })
  })
  const allGroups = $derived(groupItems(searched, app.settings.accepted, day))
  const groups = $derived(
    allGroups
      .filter(group => filter === 'tutti' || group.level === (filter === 'accettati' ? 'accepted' : filter))
      .map(group => (order === 'nome' ? { ...group, items: group.items.toSorted((a, b) => collator.compare(a.name, b.name)) } : group))
  )

  // How many per level, for the filter links (search included)
  const counts = $derived(Object.fromEntries(allGroups.map(group => [group.level, group.items.length])) as Record<string, number>)
  const FILTERS = $derived([
    { id: 'tutti' as ListFilter, word: 'Tutti', count: searched.length },
    ...LEVELS.filter(level => counts[level]).map(level => ({
      id: level as ListFilter,
      word: LEVEL_COUNT[level][1].charAt(0).toUpperCase() + LEVEL_COUNT[level][1].slice(1),
      count: counts[level]
    })),
    ...(counts.accepted ? [{ id: 'accettati' as ListFilter, word: 'Accettati', count: counts.accepted }] : [])
  ])

  // Installed version, and the one WinGet offers after the arrow. Python writes
  // an internal number in the registry, so the version read from the name is shown.
  function versions(item: Assessment): string {
    if (item.kind === 'os') return item.version ?? ''
    const installed = item.comparedVersion ?? item.version ?? 'versione non indicata'
    return item.update?.via === 'winget' && item.update.version ? `${installed} → ${item.update.version}` : installed
  }
</script>

<section class="list" aria-label="Elenco dei programmi">
  <div class="tools">
    <label class="search">
      <span class="visually-hidden">Cerca un programma</span>
      <input class="field" type="search" placeholder="Cerca un programma" bind:value={query} />
    </label>
    <label class="order">
      <span>Ordine nei gruppi</span>
      <select class="field" bind:value={order}>
        <option value="urgenza">per urgenza</option>
        <option value="nome">per nome</option>
      </select>
    </label>
  </div>

  <nav class="chips" aria-label="Filtra per livello">
    {#each FILTERS as option (option.id)}
      <a class="chip" href={sectionHref('programmi', option.id)} aria-current={filter === option.id ? 'true' : undefined}>
        {#if option.id !== 'tutti'}<LevelMark level={option.id === 'accettati' ? 'accepted' : option.id} />{/if}
        {option.word} <span class="n">{option.count}</span>
      </a>
    {/each}
  </nav>

  {#if searched.length === 0}
    <div class="empty">
      <p>Nessun programma corrisponde a «{query}».</p>
      <button type="button" class="button" onclick={() => (query = '')}>Cancella la ricerca</button>
    </div>
  {:else if groups.length === 0}
    <div class="empty">
      <p>
        {filter === 'accettati'
          ? 'Nessun rischio accettato.'
          : `Nessun programma a livello ${LEVEL_WORD[filter as keyof typeof LEVEL_WORD]?.toLowerCase() ?? ''}${query ? ' tra quelli trovati' : ''}.`}
      </p>
      <a class="button" href={sectionHref('programmi')}>Mostra tutti i programmi</a>
    </div>
  {/if}

  {#each groups as group (group.level)}
    <section class="group" id="gruppo-{group.level}" aria-labelledby="titolo-{group.level}">
      <h2 id="titolo-{group.level}" class="group-title">
        <LevelMark level={group.level} />
        <span class="word">{group.level === 'accepted' ? 'Rischi accettati' : LEVEL_WORD[group.level]}</span>
        <span class="count">{group.items.length}</span>
        <span class="hint">{group.level === 'accepted' ? 'esclusi dal verdetto fino alla scadenza' : LEVEL_HINT[group.level]}</span>
      </h2>
      <ul>
        {#each group.items as item (item.key)}
          {const parked = $derived(isAccepted(item, app.settings.accepted, day))}
          <li>
            <button
              type="button"
              class="row"
              data-key={item.key}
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

  {#if groups.length > 0 && filter !== 'tutti'}
    <p class="small muted">
      {groups[0].items.length} {plural(groups[0].items.length, 'elemento', 'elementi')} di {searched.length}.
      <a href={sectionHref('programmi')}>Mostra tutti</a>
    </p>
  {/if}
</section>

<style>
  .list {
    display: grid;
    gap: 16px;
    align-content: start;
    min-width: 0;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 20px;
  }

  .search {
    flex: 1 1 260px;
    max-width: 420px;
  }

  .order {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-size: var(--size-s);
  }

  .order select {
    width: auto;
    color: var(--ink);
    font-size: var(--size-m);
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

  .count {
    font-variant-numeric: tabular-nums;
  }

  .hint {
    color: var(--muted);
    font-weight: 400;
    font-size: var(--size-s);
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

  .small {
    font-size: var(--size-s);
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
