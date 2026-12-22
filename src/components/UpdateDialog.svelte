<script lang="ts">
  import type { Assessment } from '../lib/types.ts'
  import Dialog from './Dialog.svelte'

  let {
    item,
    demo,
    onconfirm,
    onclose
  }: { item: Assessment | null; demo: boolean; onconfirm: (item: Assessment) => void; onclose: () => void } = $props()

  const label = $derived(item?.catalog?.label ?? item?.name ?? '')
</script>

<Dialog open={item !== null} title="Aggiornare {label}?" {onclose} closeLabel="Annulla">
  {#if item}
    <p>
      WinGet scarica l'installazione ufficiale{item.update?.version ? ` della versione ${item.update.version}` : ''} e la avvia
      senza finestre. Può durare qualche minuto: intanto puoi continuare a usare Vedetta.
    </p>
    <ul>
      <li>Chiudi {label} prima di continuare.</li>
      <li>Windows potrebbe chiederti l'autorizzazione con la finestra di Controllo dell'account utente.</li>
    </ul>
    {#if demo}
      <p class="note">Modalità prova: l'aggiornamento è simulato e non viene installato niente.</p>
    {/if}
  {/if}
  {#snippet footer()}
    <button type="button" class="button" onclick={onclose}>Annulla</button>
    <button type="button" class="button primary" onclick={() => item && onconfirm(item)}>Aggiorna {label}</button>
  {/snippet}
</Dialog>

<style>
  ul {
    margin: 0;
    padding-left: 18px;
  }

  .note {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--brand-soft);
    font-size: var(--size-s);
  }
</style>
