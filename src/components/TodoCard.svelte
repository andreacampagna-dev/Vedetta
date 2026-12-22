<script lang="ts">
  // The few things to do first, each with the action that fixes it
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { LEVEL_WORD, withIds } from '../lib/format.ts'
  import { compareUrgency } from '../lib/risk.ts'
  import { isProblem, itemLabel } from '../lib/timeline.ts'
  import type { Assessment } from '../lib/types.ts'
  import LevelMark from './LevelMark.svelte'

  let {
    app,
    onupdate,
    onupdateall
  }: { app: VedettaApp; onupdate: (item: Assessment) => void; onupdateall: () => void } = $props()

  const SHOWN = 5
  const problems = $derived(app.openItems.filter(item => isProblem(item.level)).toSorted(compareUrgency))
  const updatable = $derived(app.openItems.filter(item => item.update?.wingetId))
  const busy = $derived(app.upgrading !== null || app.batch !== null || app.phase === 'running')
</script>

<section class="card todo" aria-labelledby="todo-title">
  <div class="card-head">
    <h2 id="todo-title">Da sistemare</h2>
    {#if updatable.length > 1}
      <button type="button" class="button" disabled={busy} onclick={onupdateall}>Aggiorna tutti con WinGet ({updatable.length})</button>
    {/if}
  </div>

  {#if problems.length === 0}
    <p class="muted">Niente di critico, alto o medio. Gli aggiornamenti minori sono nella sezione Programmi.</p>
  {:else}
    <ul>
      {#each problems.slice(0, SHOWN) as item (item.key)}
        <li>
          <span class="mark"><LevelMark level={item.level} /></span>
          <div class="what">
            <a class="name" href="#programmi" onclick={() => app.reveal(item.key)}>{itemLabel(item)}</a>
            <span class="level">{LEVEL_WORD[item.level]}</span>
            <p class="reason">{#each withIds(item.reason) as part, i (i)}{#if part.id}<span class="id">{part.text}</span>{:else}{part.text}{/if}{/each}</p>
          </div>
          <div class="do">
            {#if item.update?.via === 'windows-update'}
              <button type="button" class="button" onclick={() => app.open('ms-settings:windowsupdate')}>Apri Windows Update</button>
            {:else if item.update?.wingetId}
              <button type="button" class="button" disabled={busy} onclick={() => onupdate(item)}>
                {app.upgrading === item.key ? 'In corso…' : `Aggiorna ${itemLabel(item)}`}
              </button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
    {#if problems.length > SHOWN}
      <p><a class="tap" href="#programmi">Tutti i {problems.length} problemi nella sezione Programmi</a></p>
    {/if}
  {/if}
</section>

<style>
  .card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  h2 {
    font-size: var(--size-l);
  }

  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 12px minmax(0, 1fr) auto;
    align-items: start;
    gap: 4px 12px;
    padding: 12px 0;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  .mark {
    padding-top: 2px;
  }

  .what {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 10px;
    min-width: 0;
  }

  .name {
    color: var(--ink);
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .level {
    color: var(--muted);
    font-size: var(--size-s);
  }

  .reason {
    flex-basis: 100%;
    color: var(--muted);
    font-size: var(--size-s);
  }

  .id {
    white-space: nowrap;
  }

  .do {
    display: flex;
    justify-content: flex-end;
  }

  /* Long program names wrap inside their button on a narrow phone */
  .button {
    white-space: normal;
  }

  @media (max-width: 640px) {
    li {
      grid-template-columns: 12px minmax(0, 1fr);
    }

    .do {
      grid-column: 2;
      justify-content: flex-start;
    }
  }
</style>
