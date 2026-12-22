<script lang="ts">
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { errorText } from '../lib/bridge.ts'
  import type { Theme } from '../lib/types.ts'
  import Dialog from './Dialog.svelte'

  let { app, open, onclose }: { app: VedettaApp; open: boolean; onclose: () => void } = $props()

  let key = $state('')
  let keyMessage = $state('')
  let moduleMessage = $state('')
  let installing = $state(false)
  let cacheMessage = $state('')

  const THEMES: { value: Theme; label: string }[] = [
    { value: 'system', label: 'Come Windows' },
    { value: 'light', label: 'Chiaro' },
    { value: 'dark', label: 'Scuro' }
  ]

  const electron = $derived(app.platform?.runtime === 'electron')
  const winget = $derived(app.report?.wingetStatus ?? 'not-run')

  async function saveKey(event: SubmitEvent) {
    event.preventDefault()
    keyMessage = ''
    try {
      await app.setNvdKey(key.trim())
      key = ''
      keyMessage = 'Chiave salvata.'
    } catch (error) {
      keyMessage = errorText(error).message
    }
  }

  async function removeKey() {
    await app.setNvdKey(null)
    keyMessage = 'Chiave rimossa.'
  }

  async function installModule() {
    if (!app.bridge) return
    installing = true
    moduleMessage = 'Installazione in corso, può durare un minuto…'
    try {
      const result = await app.bridge.installWingetModule()
      moduleMessage = result.ok ? 'Modulo installato. Il prossimo controllo mostrerà gli aggiornamenti.' : `Installazione non riuscita. ${result.message ?? ''}`.trim()
    } catch (error) {
      moduleMessage = `Installazione non riuscita. ${errorText(error).message}`
    } finally {
      installing = false
    }
  }

  async function clearCache() {
    await app.bridge?.clearCache()
    cacheMessage = 'Dati scaricati eliminati: il prossimo controllo li scarica di nuovo.'
  }
</script>

<Dialog {open} title="Impostazioni" {onclose} wide>
  <section>
    <h3>Aspetto</h3>
    <fieldset class="themes">
      <legend class="visually-hidden">Tema</legend>
      {#each THEMES as theme (theme.value)}
        <label class="choice">
          <input type="radio" name="tema" value={theme.value} checked={app.settings.theme === theme.value} onchange={() => app.setTheme(theme.value)} />
          {theme.label}
        </label>
      {/each}
    </fieldset>
  </section>

  <section>
    <h3>Chiave API dell'NVD</h3>
    <p>
      Senza chiave l'NVD accetta 5 richieste ogni 30 secondi; con una chiave, gratuita, 50. Il primo controllo passa da qualche
      minuto a meno di uno. La chiave resta su questo PC, cifrata con il tuo account di Windows.
    </p>
    <p><a class="tap" href="https://nvd.nist.gov/developers/request-an-api-key" target="_blank" rel="noreferrer">Richiedi una chiave all'NVD</a></p>
    {#if !electron}
      <p class="small">Nella prova nel browser la chiave non viene salvata né usata: vedi solo come si comporta l'impostazione.</p>
    {/if}
    {#if app.settings.hasNvdKey}
      <p class="status">Una chiave è salvata.</p>
      <div class="row">
        <button type="button" class="button" onclick={removeKey}>Rimuovi la chiave</button>
      </div>
    {:else if !app.settings.canStoreSecrets}
      <p class="status">Questo sistema non offre la cifratura, quindi la chiave non si può salvare.</p>
    {:else}
      <form class="row" onsubmit={saveKey}>
        <label class="grow">
          <span class="visually-hidden">Chiave API</span>
          <input class="field mono" type="password" autocomplete="off" spellcheck="false" placeholder="Incolla la chiave" bind:value={key} />
        </label>
        <button type="submit" class="button primary" disabled={!key.trim()}>Salva la chiave</button>
      </form>
    {/if}
    <p class="message" role="status">{keyMessage}</p>
  </section>

  <section>
    <h3>WinGet</h3>
    <p>
      Vedetta vede e installa gli aggiornamenti con il modulo PowerShell Microsoft.WinGet.Client. Si installa per il tuo utente
      da PowerShell Gallery, senza diritti di amministratore.
    </p>
    {#if winget === 'ok'}
      <p class="status">Il modulo è installato e ha risposto all'ultimo controllo.</p>
    {:else if winget === 'module-missing'}
      <p class="status">Il modulo non è installato.</p>
    {:else if winget === 'winget-error'}
      <p class="status">All'ultimo controllo WinGet non ha risposto.</p>
    {:else}
      <p class="status">Lo stato si vede dopo il primo controllo.</p>
    {/if}
    {#if electron && winget !== 'ok'}
      <div class="row">
        <button type="button" class="button" disabled={installing} onclick={installModule}>Installa il modulo WinGet</button>
      </div>
    {/if}
    <p class="message" role="status">{moduleMessage}</p>
  </section>

  <section>
    <h3>Dati scaricati</h3>
    <p>
      Le vulnerabilità e i cataloghi restano sul PC per rendere veloci i controlli successivi: l'NVD per 12 ore, poi Vedetta
      scarica solo le modifiche.
    </p>
    <div class="row">
      <button type="button" class="button" onclick={clearCache}>Elimina i dati scaricati</button>
    </div>
    <p class="message" role="status">{cacheMessage}</p>
  </section>

  <section>
    <h3>Informazioni</h3>
    <p>
      Vedetta {app.platform?.appVersion ?? ''}, software libero con licenza MIT.
      <a href="https://github.com/andreacampagna-dev/Vedetta" target="_blank" rel="noreferrer">Codice sorgente su GitHub</a>
    </p>
  </section>
</Dialog>

<style>
  section {
    display: grid;
    gap: 8px;
  }

  section + section {
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }

  h3 {
    font-size: var(--size-l);
  }

  .themes {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .choice {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    cursor: pointer;
  }

  input[type='radio'] {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: var(--brand);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .grow {
    flex: 1 1 260px;
  }

  .status {
    font-weight: 650;
  }

  .message:empty {
    display: none;
  }

  .message,
  .small {
    font-size: var(--size-s);
  }
</style>
