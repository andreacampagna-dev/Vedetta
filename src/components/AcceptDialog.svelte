<script lang="ts">
  import { addDays, longDate, today } from '../lib/format.ts'
  import type { Assessment } from '../lib/types.ts'
  import Dialog from './Dialog.svelte'

  let {
    item,
    onconfirm,
    onclose
  }: { item: Assessment | null; onconfirm: (item: Assessment, days: number, note: string) => void; onclose: () => void } = $props()

  let days = $state(30)
  let note = $state('')

  const label = $derived(item?.catalog?.label ?? item?.name ?? '')
  const DURATIONS = [7, 30, 90]

  $effect(() => {
    // A new program starts from the default choice
    if (item) {
      days = 30
      note = ''
    }
  })
</script>

<Dialog open={item !== null} title="Accetti il rischio per {label}?" {onclose} closeLabel="Annulla">
  {#if item}
    <p>
      Il programma esce dal verdetto fino alla data scelta e resta nell'elenco, tra i rischi accettati. Se cambi versione
      l'accettazione decade da sola.
    </p>
    {#if item.level === 'critico'}
      <p class="warn">Attenzione: una vulnerabilità di questa versione è già sfruttata dagli attaccanti.</p>
    {/if}
    <fieldset>
      <legend>Per quanto tempo</legend>
      {#each DURATIONS as option (option)}
        <label class="choice">
          <input type="radio" name="durata" value={option} bind:group={days} />
          {option} giorni, fino al {longDate(addDays(today(), option))}
        </label>
      {/each}
    </fieldset>
    <label class="note">
      <span>Motivo (facoltativo)</span>
      <textarea class="field" rows="3" maxlength="300" bind:value={note} placeholder="Per esempio: serve al gestionale, che non funziona con le versioni nuove"></textarea>
    </label>
  {/if}
  {#snippet footer()}
    <button type="button" class="button" onclick={onclose}>Annulla</button>
    <button type="button" class="button primary" onclick={() => item && onconfirm(item, days, note)}>Accetto il rischio</button>
  {/snippet}
</Dialog>

<style>
  fieldset {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 6px;
    font-weight: 650;
  }

  .choice {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
  }

  input[type='radio'] {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: var(--brand);
  }

  .note {
    display: grid;
    gap: 6px;
    font-weight: 650;
  }

  textarea {
    font-weight: 400;
    resize: vertical;
  }

  .warn {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--warn-bg);
    font-size: var(--size-s);
  }
</style>
