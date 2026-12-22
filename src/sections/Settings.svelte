<script lang="ts">
  import SectionHeader from '../components/SectionHeader.svelte'
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { errorText } from '../lib/bridge.ts'
  import { longDate, today } from '../lib/format.ts'
  import type { Theme } from '../lib/types.ts'

  let { app }: { app: VedettaApp } = $props()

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
  const day = today()
  const accepted = $derived(app.settings.accepted.filter(risk => risk.until >= day))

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

<SectionHeader title="Impostazioni" />

<div class="sections">
  <section class="card" aria-labelledby="impostazioni-aspetto">
    <h2 id="impostazioni-aspetto">Aspetto</h2>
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

  <section class="card" aria-labelledby="impostazioni-apertura">
    <h2 id="impostazioni-apertura">Controllo all'apertura</h2>
    <label class="choice">
      <input type="checkbox" checked={app.settings.autoCheck} onchange={event => app.setAutoCheck(event.currentTarget.checked)} />
      Controlla da solo quando apro Vedetta e l'ultimo controllo ha più di un giorno
    </label>
    <p class="small muted">Il controllo parte subito, mentre guardi il risultato precedente. Puoi sempre farlo a mano con «Controlla di nuovo».</p>
    {#if !electron}
      <p class="small">Nella prova nel browser la scelta vale fino a quando ricarichi la pagina.</p>
    {/if}
  </section>

  <section class="card" aria-labelledby="impostazioni-chiave">
    <h2 id="impostazioni-chiave">Chiave API dell'NVD</h2>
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

  <section class="card" aria-labelledby="impostazioni-rischi">
    <h2 id="impostazioni-rischi">Rischi accettati</h2>
    {#if accepted.length === 0}
      <p class="muted">Nessuno. Un rischio si accetta dalla scheda di un programma, per 7, 30 o 90 giorni.</p>
    {:else}
      <ul class="accepted">
        {#each accepted as risk (risk.key)}
          <li>
            <span class="what">
              <strong>{risk.name}</strong>{risk.version ? ` ${risk.version}` : ''}
              <span class="small muted">fino al {longDate(risk.until)}{risk.note ? `: ${risk.note}` : ''}</span>
            </span>
            <button type="button" class="button" onclick={() => app.revoke(risk.key)}>Annulla<span class="visually-hidden"> l'accettazione di {risk.name}</span></button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="card" aria-labelledby="impostazioni-winget">
    <h2 id="impostazioni-winget">WinGet</h2>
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

  <section class="card" aria-labelledby="impostazioni-dati">
    <h2 id="impostazioni-dati">Dati scaricati</h2>
    <p>
      Le vulnerabilità e i cataloghi restano sul PC per rendere veloci i controlli successivi: l'NVD per 12 ore, poi Vedetta
      scarica solo le modifiche.
    </p>
    <div class="row">
      <button type="button" class="button" onclick={clearCache}>Elimina i dati scaricati</button>
    </div>
    <p class="message" role="status">{cacheMessage}</p>
  </section>

  <section class="card" aria-labelledby="impostazioni-informazioni">
    <h2 id="impostazioni-informazioni">Informazioni</h2>
    <p>
      Vedetta {app.platform?.appVersion ?? ''}, software libero con licenza MIT.
      <a href="https://github.com/andreacampagna-dev/Vedetta" target="_blank" rel="noreferrer">Codice sorgente su GitHub</a>
    </p>
  </section>
</div>

<style>
  .sections {
    display: grid;
    gap: 16px;
    max-width: 820px;
  }

  /* On a wide screen the panels flow in two columns, each still easy to read */
  @media (min-width: 1500px) {
    .sections {
      display: block;
      max-width: 1700px;
      columns: 2;
      column-gap: 16px;
    }

    .sections > section {
      margin-bottom: 16px;
      break-inside: avoid;
    }
  }

  .card {
    gap: 8px;
  }

  h2 {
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
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
  }

  input[type='radio'],
  input[type='checkbox'] {
    flex: none;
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

  .accepted {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .accepted li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 10px 0;
  }

  .accepted li + li {
    border-top: 1px solid var(--line);
  }

  .what {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
