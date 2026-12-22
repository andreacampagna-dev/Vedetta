<script lang="ts">
  import LevelMark from '../components/LevelMark.svelte'
  import SectionHeader from '../components/SectionHeader.svelte'
</script>

<SectionHeader title="Come funziona" />

<div class="sections">
  <section class="card" aria-labelledby="guida-livelli">
    <h2 id="guida-livelli">I livelli</h2>
    <dl class="levels">
      <div><dt><LevelMark level="critico" /> Critico</dt><dd>La versione installata ha una vulnerabilità nel catalogo KEV della CISA: qualcuno la sta già usando per attaccare.</dd></div>
      <div><dt><LevelMark level="alto" /> Alto</dt><dd>Il programma non riceve più aggiornamenti di sicurezza, oppure ha una vulnerabilità con EPSS dal 10% o CVSS da 9,0.</dd></div>
      <div><dt><LevelMark level="medio" /> Medio</dt><dd>Una vulnerabilità con CVSS da 7,0 o EPSS dall'1%.</dd></div>
      <div><dt><LevelMark level="basso" /> Basso</dt><dd>Solo vulnerabilità meno gravi, oppure un aggiornamento disponibile.</dd></div>
      <div><dt><LevelMark level="ok" /> In regola</dt><dd>Il programma è nel catalogo, i dati sono arrivati e non c'è niente da segnalare.</dd></div>
      <div><dt><LevelMark level="na" /> Non valutabile</dt><dd>Il programma non è nel catalogo, oppure i dati non sono arrivati.</dd></div>
    </dl>
  </section>

  <section class="card" aria-labelledby="guida-fonti">
    <h2 id="guida-fonti">Le fonti</h2>
    <ul>
      <li><a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noreferrer">Catalogo KEV della CISA</a>: le vulnerabilità sfruttate in attacchi reali.</li>
      <li><a href="https://nvd.nist.gov/" target="_blank" rel="noreferrer">NVD del NIST</a>: le vulnerabilità con le versioni interessate e il punteggio CVSS.</li>
      <li><a href="https://www.first.org/epss/" target="_blank" rel="noreferrer">EPSS di FIRST</a>: la probabilità che una vulnerabilità venga sfruttata nei prossimi 30 giorni.</li>
      <li><a href="https://endoflife.date/" target="_blank" rel="noreferrer">endoflife.date</a>: fino a quando Windows, Office, Python e Node.js ricevono aggiornamenti.</li>
      <li><a href="https://learn.microsoft.com/windows/package-manager/" target="_blank" rel="noreferrer">WinGet</a>: gli aggiornamenti disponibili e la loro installazione.</li>
      <li>
        Windows Update, sul PC: la cronologia degli aggiornamenti installati o falliti, letta dall'interfaccia di Windows Update,
        e l'elenco degli aggiornamenti installati che dà Get-HotFix. Gli aggiornamenti di sicurezza si riconoscono dalla
        classificazione che Microsoft dà a ciascuno o, quando la cronologia non la riporta, da come Get-HotFix li chiama.
      </li>
    </ul>
  </section>

  <section class="card" aria-labelledby="guida-storico">
    <h2 id="guida-storico">Lo storico</h2>
    <p>
      Dopo ogni controllo Vedetta tiene il verdetto, quanti problemi ci sono per livello e cosa è cambiato rispetto al controllo
      prima: programmi aggiornati, installati o rimossi, problemi comparsi o risolti. Tiene anche gli aggiornamenti fatti con
      WinGet e i rischi accettati. Lo storico resta su questo PC, nella cartella di Vedetta, e non esce da lì.
    </p>
    <p>
      Un programma che una volta non si riesce a valutare (per esempio perché l'NVD non risponde) non conta come risolto: per
      dire che un problema non c'è più servono dati nuovi.
    </p>
  </section>

  <section class="card" aria-labelledby="guida-limiti">
    <h2 id="guida-limiti">I limiti</h2>
    <ul>
      <li>
        Vedetta controlla le vulnerabilità solo dei programmi del suo catalogo, dove il nome del prodotto nell'NVD è stato
        verificato a mano. Gli altri restano non valutabili: un nome indovinato porterebbe le vulnerabilità di un altro programma.
      </li>
      <li>
        Dal 15 aprile 2026 il NIST analizza in dettaglio solo una parte delle nuove vulnerabilità: quelle nel catalogo KEV, quelle
        dei software usati dal governo federale e dei software critici. Le altre possono comparire nell'NVD senza le versioni
        interessate, e senza versioni Vedetta non le conta.
      </li>
      <li>EPSS è una stima statistica, non una certezza: serve a decidere l'ordine, non a ignorare una vulnerabilità.</li>
      <li>Le app installate dal Microsoft Store non sono nell'elenco.</li>
      <li>
        La cronologia di Windows Update mostra cosa è stato installato e cosa no, ma il livello di Windows lo decide la build
        confrontata con l'NVD: una build aggiornata è la prova che gli aggiornamenti cumulativi ci sono.
      </li>
    </ul>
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

  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 18px;
  }

  .levels {
    display: grid;
    gap: 10px;
    margin: 0;
  }

  .levels div {
    display: grid;
    grid-template-columns: 150px 1fr;
    gap: 12px;
  }

  dt {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 650;
  }

  dd {
    margin: 0;
  }

  @media (max-width: 560px) {
    .levels div {
      grid-template-columns: 1fr;
      gap: 2px;
    }
  }
</style>
