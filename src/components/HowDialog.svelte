<script lang="ts">
  import Dialog from './Dialog.svelte'
  import LevelMark from './LevelMark.svelte'

  let { open, onclose }: { open: boolean; onclose: () => void } = $props()
</script>

<Dialog {open} title="Come lavora Vedetta" {onclose} wide>
  <section>
    <h3>I livelli</h3>
    <dl class="levels">
      <div><dt><LevelMark level="critico" /> Critico</dt><dd>La versione installata ha una vulnerabilità nel catalogo KEV della CISA: qualcuno la sta già usando per attaccare.</dd></div>
      <div><dt><LevelMark level="alto" /> Alto</dt><dd>Il programma non riceve più aggiornamenti di sicurezza, oppure ha una vulnerabilità con EPSS dal 10% o CVSS da 9,0.</dd></div>
      <div><dt><LevelMark level="medio" /> Medio</dt><dd>Una vulnerabilità con CVSS da 7,0 o EPSS dall'1%.</dd></div>
      <div><dt><LevelMark level="basso" /> Basso</dt><dd>Solo vulnerabilità meno gravi, oppure un aggiornamento disponibile.</dd></div>
      <div><dt><LevelMark level="ok" /> In regola</dt><dd>Il programma è nel catalogo, i dati sono arrivati e non c'è niente da segnalare.</dd></div>
      <div><dt><LevelMark level="na" /> Non valutabile</dt><dd>Il programma non è nel catalogo, oppure i dati non sono arrivati.</dd></div>
    </dl>
  </section>

  <section>
    <h3>Le fonti</h3>
    <ul>
      <li><a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noreferrer">Catalogo KEV della CISA</a>: le vulnerabilità sfruttate in attacchi reali.</li>
      <li><a href="https://nvd.nist.gov/" target="_blank" rel="noreferrer">NVD del NIST</a>: le vulnerabilità con le versioni interessate e il punteggio CVSS.</li>
      <li><a href="https://www.first.org/epss/" target="_blank" rel="noreferrer">EPSS di FIRST</a>: la probabilità che una vulnerabilità venga sfruttata nei prossimi 30 giorni.</li>
      <li><a href="https://endoflife.date/" target="_blank" rel="noreferrer">endoflife.date</a>: fino a quando Windows, Office, Python e Node.js ricevono aggiornamenti.</li>
      <li><a href="https://learn.microsoft.com/windows/package-manager/" target="_blank" rel="noreferrer">WinGet</a>: gli aggiornamenti disponibili e la loro installazione.</li>
    </ul>
  </section>

  <section>
    <h3>I limiti</h3>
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
    </ul>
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
