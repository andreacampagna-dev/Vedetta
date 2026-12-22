<script lang="ts">
  // What changed, day by day, newest first: problems that appeared or went
  // away, programs updated, installed or removed, and what was done in Vedetta
  import { dayText, plural } from '../lib/format.ts'
  import type { EventKind, HistoryEvent } from '../lib/history.ts'
  import { eventsByDay } from '../lib/timeline.ts'
  import LevelMark from './LevelMark.svelte'

  let { events }: { events: HistoryEvent[] } = $props()

  type Topic = 'tutti' | 'problemi' | 'programmi' | 'azioni'
  const TOPICS: { id: Topic; word: string; kinds: EventKind[] }[] = [
    { id: 'tutti', word: 'Tutto', kinds: [] },
    { id: 'problemi', word: 'Problemi', kinds: ['nuovo', 'risolto', 'livello'] },
    { id: 'programmi', word: 'Programmi e Windows', kinds: ['aggiornato', 'installato', 'rimosso', 'windows', 'primo'] },
    { id: 'azioni', word: 'Azioni in Vedetta', kinds: ['winget', 'accettato', 'revocato'] }
  ]

  let topic = $state<Topic>('tutti')
  let limit = $state(80)

  const TIME = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })

  const chosen = $derived.by(() => {
    const kinds = TOPICS.find(t => t.id === topic)?.kinds ?? []
    return kinds.length ? events.filter(event => kinds.includes(event.kind)) : events
  })
  const days = $derived(eventsByDay(chosen.toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit)))
  const counts = $derived(Object.fromEntries(TOPICS.map(t => [t.id, t.kinds.length ? events.filter(e => t.kinds.includes(e.kind)).length : events.length])))

  const WHAT: Partial<Record<EventKind, string>> = {
    winget: 'WinGet',
    accettato: 'Accettato',
    revocato: 'Revocato',
    installato: 'Installato',
    rimosso: 'Rimosso',
    aggiornato: 'Aggiornato',
    windows: 'Windows',
    primo: 'Inizio'
  }
</script>

<div class="events">
  <fieldset class="chips">
    <legend class="visually-hidden">Quali eventi</legend>
    {#each TOPICS as option (option.id)}
      <label class="chip">
        <input type="radio" name="eventi" value={option.id} bind:group={topic} />
        {option.word} <span class="n">{counts[option.id]}</span>
      </label>
    {/each}
  </fieldset>

  {#if days.length === 0}
    <p class="muted">Nessun evento di questo tipo nel periodo scelto.</p>
  {:else}
    {#each days as day (day.day)}
      <section class="day" aria-label={dayText(day.day)}>
        <h3>{dayText(day.day)}</h3>
        <ul>
          {#each day.events as event, i (`${event.at}-${i}`)}
            <li>
              <span class="time">{TIME.format(new Date(event.at))}</span>
              <span class="mark">
                {#if event.level && (event.kind === 'nuovo' || event.kind === 'risolto' || event.kind === 'livello')}
                  <LevelMark level={event.level} />
                {:else if WHAT[event.kind]}
                  <span class={['tag', { failed: event.ok === false }]}>{WHAT[event.kind]}</span>
                {/if}
              </span>
              <span class="text">{event.text}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    {#if chosen.length > limit}
      <button type="button" class="button" onclick={() => (limit += 80)}>
        Mostra altri {Math.min(80, chosen.length - limit)} {plural(Math.min(80, chosen.length - limit), 'evento', 'eventi')}
      </button>
    {/if}
  {/if}
</div>

<style>
  .events {
    display: grid;
    gap: 16px;
    justify-items: start;
  }

  .day {
    display: grid;
    gap: 6px;
    width: 100%;
  }

  h3 {
    font-size: var(--size-m);
  }

  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 44px 88px minmax(0, 1fr);
    align-items: baseline;
    gap: 4px 10px;
    padding: 8px 0;
  }

  li + li {
    border-top: 1px solid var(--line);
  }

  .time {
    color: var(--muted);
    font-size: var(--size-s);
    font-variant-numeric: tabular-nums;
  }

  .mark {
    display: inline-flex;
    align-items: center;
    align-self: center;
  }

  .tag {
    padding: 1px 6px;
    border-radius: var(--radius-tag);
    background: var(--bg);
    color: var(--muted);
    font-size: var(--size-s);
  }

  .tag.failed {
    background: var(--warn-bg);
    color: var(--ink);
  }

  .text {
    max-width: 100ch;
    overflow-wrap: anywhere;
  }

  @media (max-width: 560px) {
    li {
      grid-template-columns: 44px minmax(0, 1fr);
    }

    .mark {
      grid-column: 2;
      justify-self: start;
    }

    .text {
      grid-column: 2;
    }
  }
</style>
