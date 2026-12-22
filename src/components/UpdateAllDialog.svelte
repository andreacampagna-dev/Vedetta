<script lang="ts">
  import { plural } from '../lib/format.ts'
  import { itemLabel } from '../lib/timeline.ts'
  import type { Assessment } from '../lib/types.ts'
  import Dialog from './Dialog.svelte'

  let {
    items,
    demo,
    onconfirm,
    onclose
  }: { items: Assessment[]; demo: boolean; onconfirm: (items: Assessment[]) => void; onclose: () => void } = $props()

  const n = $derived(items.length)
</script>

<Dialog open={n > 0} title="Aggiornare {n} {plural(n, 'programma', 'programmi')}?" {onclose} closeLabel="Annulla">
  <p>WinGet li aggiorna uno dopo l'altro con le installazioni ufficiali, poi Vedetta controlla di nuovo il PC.</p>
  <ul class="list">
    {#each items as item (item.key)}
      <li>
        <strong>{itemLabel(item)}</strong>
        <span class="mono">{item.comparedVersion ?? item.version ?? ''} → {item.update?.version ?? 'nuova versione'}</span>
      </li>
    {/each}
  </ul>
  <ul>
    <li>Chiudi questi programmi prima di continuare.</li>
    <li>Windows potrebbe chiederti l'autorizzazione con la finestra di Controllo dell'account utente, una volta per programma.</li>
  </ul>
  {#if demo}
    <p class="note">Modalità prova: gli aggiornamenti sono simulati e non viene installato niente.</p>
  {/if}
  {#snippet footer()}
    <button type="button" class="button" onclick={onclose}>Annulla</button>
    <button type="button" class="button primary" onclick={() => onconfirm(items)}>Aggiorna {n} {plural(n, 'programma', 'programmi')}</button>
  {/snippet}
</Dialog>

<style>
  ul {
    margin: 0;
    padding-left: 18px;
  }

  .list {
    display: grid;
    gap: 4px;
    padding: 10px 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius-control);
    list-style: none;
  }

  .list li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 12px;
  }

  .mono {
    color: var(--muted);
    font-size: var(--size-s);
  }

  .note {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--brand-soft);
    font-size: var(--size-s);
  }
</style>
