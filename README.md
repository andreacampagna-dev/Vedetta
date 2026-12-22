<img src="build-resources/icon.png" width="72" height="72" alt="">

# Vedetta

Vedetta legge i programmi installati su un PC Windows, cerca gli aggiornamenti con WinGet e dice, per ognuno, quanto è rischioso tenerlo così com'è. Il rischio viene dai cataloghi pubblici delle vulnerabilità: KEV della CISA, NVD del NIST, EPSS di FIRST e le date di fine supporto di endoflife.date.

Prima arriva il verdetto in una frase, poi i dettagli per chi li vuole: le CVE, i punteggi, le fonti con i link e il pulsante per aggiornare. Le sezioni a sinistra separano la panoramica, l'elenco dei programmi, Windows con la cronologia dei suoi aggiornamenti e lo storico dei controlli.

![La panoramica: il verdetto con l'orizzonte, cosa sistemare per primo, Windows e l'andamento dei problemi](docs/panoramica.png)

*Le immagini mostrano la modalità prova: il PC è inventato, le vulnerabilità sono record reali di KEV e NVD copiati il 22 dicembre 2026.*

## Cosa fa

- Elenca i programmi dal registro di Windows (le stesse voci di "App installate") e la versione esatta di Windows, build compresa.
- Per i programmi del suo catalogo scarica dall'NVD le vulnerabilità e controlla, configurazione per configurazione, se riguardano proprio la versione installata.
- Segna come **critico** ogni programma con una vulnerabilità del catalogo KEV, cioè già usata negli attacchi.
- Controlla la fine del supporto di Windows, Office, Python e Node.js.
- Mostra gli aggiornamenti disponibili con WinGet e li installa con un clic, dopo una conferma.
- Aggiorna tutti i programmi che WinGet può aggiornare in un colpo solo, uno dopo l'altro, e poi ricontrolla il PC.
- Permette di accettare un rischio per 7, 30 o 90 giorni, con un motivo: il programma esce dal verdetto fino alla scadenza.
- Legge la cronologia di Windows Update: l'ultimo aggiornamento di sicurezza installato, quelli che non si sono installati (con il codice d'errore) e le note di Microsoft per ogni KB.
- Tiene lo storico dei controlli: quanti problemi c'erano a ogni controllo e cosa è cambiato in mezzo (problemi comparsi o risolti, programmi aggiornati, installati o rimossi, azioni fatte in Vedetta).
- Salva un rapporto in PDF e l'elenco dei programmi in CSV per Excel.
- Può ripetere il controllo da solo all'apertura, se l'ultimo ha più di un giorno.

![La sezione Windows: aggiornamenti installati e falliti, accanto alla scheda di Windows](docs/windows.png)

## Novità della 1.1

- Barra laterale con le sezioni Panoramica, Programmi, Windows, Storico, Impostazioni e Come funziona; sul telefono le sezioni stanno in un menu.
- Sezione Windows con la cronologia di Windows Update, filtrata per tipo (sicurezza, antivirus, driver, altri) e per esito.
- Storico: il grafico dei problemi aperti dopo ogni controllo, con il verdetto di ogni giorno, la tabella con tutti i numeri e l'elenco di cosa è cambiato.
- Panoramica con le cose da sistemare per prime, lo stato di Windows e l'andamento dei problemi.
- Filtri per livello e ordine nell'elenco, "Aggiorna tutti con WinGet", rapporto PDF, esportazione CSV, controllo automatico all'apertura e l'elenco dei rischi accettati nelle impostazioni.

Nella 1.1.1:

- a schermo intero la pagina arriva fino al bordo della finestra: la panoramica mette le tre schede su una riga, la scheda accanto agli elenchi si allarga, impostazioni e guida vanno su due colonne;
- le definizioni di Microsoft Defender si riconoscono anche con i titoli di Windows in italiano, dove il numero viene prima di "KB" ("2267602 KB"), e un tentativo fallito sparisce quando una definizione più recente si installa;
- Vedetta legge anche l'elenco di Get-HotFix: riconosce un aggiornamento di sicurezza quando la cronologia di Windows Update non ne riporta la classificazione, e non segnala più come fallito un aggiornamento installato poi a mano (un .msu dal Microsoft Update Catalog).

![Lo storico dei controlli: problemi aperti per giorno, verdetto e cosa è cambiato](docs/storico.png)

![Il controllo in corso, con i passaggi e l'orizzonte che si riempie](docs/controllo.png)

## Prova nel browser

La stessa interfaccia gira nel browser in modalità prova, senza installare niente: <https://andreacampagna-dev.github.io/Vedetta/>

Nel browser non si legge il tuo PC: l'elenco dei programmi è inventato e le vulnerabilità sono una parte dei dati reali, copiati in `src/demo/snapshot.json`. L'EPSS nella prova non viene scaricato. Anche la cronologia di Windows Update del PC di prova è inventata, ma usa aggiornamenti veri di Microsoft (numeri KB, build e date), e i controlli passati dello storico seguono i dati registrati: per esempio Chrome diventa critico il 12 novembre 2026, quando la sua CVE entra nel catalogo KEV.

## Come valuta il rischio

| Livello | Quando |
| --- | --- |
| Critico | La versione installata ha una vulnerabilità nel catalogo KEV della CISA |
| Alto | Il programma non riceve più aggiornamenti di sicurezza, oppure ha una vulnerabilità con EPSS dal 10% o CVSS da 9,0 |
| Medio | Una vulnerabilità con CVSS da 7,0 o EPSS dall'1% |
| Basso | Solo vulnerabilità meno gravi, oppure un aggiornamento disponibile per un programma controllato senza problemi |
| In regola | Il programma è nel catalogo, i dati sono arrivati e non c'è niente da segnalare |
| Non valutabile | Il programma non è nel catalogo, oppure i dati non sono arrivati |

Due regole tengono il verdetto onesto. Un programma è "In regola" solo se le sue vulnerabilità sono state davvero controllate: se l'NVD non risponde resta "Non valutabile", anche con un aggiornamento in attesa. E i record dell'NVD che indicano un prodotto senza versioni (per esempio Office, che l'NVD registra con la versione "-") non vengono contati come vulnerabilità della versione installata: la scheda dice quanti sono.

Il confronto delle versioni segue le regole dei record NVD: intervalli (`versionStartIncluding`, `versionEndExcluding`...), versioni esatte senza le pre-release, edizioni dove contano (Firefox ESR, i due canali di Acrobat, OpenVPN community), architettura per Windows (x64, x86, arm64) e configurazioni con piattaforma, dove un record che vale solo su macOS, Linux o Android non riguarda il PC.

## Il catalogo dei programmi

Vedetta cerca le vulnerabilità solo dei programmi del suo catalogo, in [`src/lib/catalog.ts`](src/lib/catalog.ts). Per ognuno il nome del prodotto nell'NVD (il CPE, per esempio `rarlab:winrar`) è stato controllato su un record reale, scritto nel campo `verifiedWith`: chiunque può aprire quelle CVE sul sito dell'NVD e trovare lo stesso nome. Un test controlla che ogni nome compaia davvero nei record salvati in `tests/fixtures/nvd`.

Oggi il catalogo comprende Windows 10 e 11, Windows Server dal 2016, Chrome, Edge, Firefox (anche ESR), Thunderbird, 7-Zip, WinRAR, Notepad++, Git, PuTTY, WinSCP, FileZilla, TortoiseGit, TortoiseSVN, KeePass, VLC, Zoom, Visual Studio Code, LibreOffice, OpenVPN, Python, Node.js, AnyDesk, TeamViewer, Wireshark, Adobe Acrobat e Reader, Cisco AnyConnect, VirtualBox, VMware Workstation, Foxit, Greenshot e, solo per la fine del supporto, Microsoft Office.

Gli altri programmi restano "Non valutabili" di proposito: un nome di prodotto indovinato porterebbe spesso le vulnerabilità di un altro programma.

Per aggiungerne uno: trova una CVE recente del programma sull'NVD, salva il record in `tests/fixtures/nvd`, aggiungi la voce al catalogo con quella CVE in `verifiedWith` e lancia `npm test`.

## Da dove vengono i dati

| Fonte | Cosa dà | Quanto spesso |
| --- | --- | --- |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Le vulnerabilità sfruttate in attacchi reali | Ogni 12 ore, con la copia che la CISA tiene su GitHub come riserva |
| [NVD](https://nvd.nist.gov/developers/vulnerabilities) | Vulnerabilità, versioni interessate, CVSS | Tutte le CVE di un prodotto la prima volta, poi solo le modifiche, al massimo ogni 12 ore |
| [EPSS](https://www.first.org/epss/) | La probabilità che una vulnerabilità venga sfruttata nei prossimi 30 giorni | Solo per le CVE che riguardano il PC, ogni 24 ore |
| [endoflife.date](https://endoflife.date/) | Le date di fine supporto | Ogni 7 giorni |
| [WinGet](https://learn.microsoft.com/windows/package-manager/) | Aggiornamenti disponibili e installazione | A ogni controllo |
| Windows Update e Get-HotFix, sul PC | La cronologia degli aggiornamenti installati e falliti, con la loro classificazione, e l'elenco di quelli installati ora | A ogni controllo |

Senza chiave l'NVD accetta 5 richieste ogni 30 secondi, con una [chiave gratuita](https://nvd.nist.gov/developers/request-an-api-key) 50 ([regole dell'NVD](https://nvd.nist.gov/developers/start-here)). Vedetta distanzia le richieste da sola: il primo controllo senza chiave può durare qualche minuto, i successivi usano i dati salvati.

Un limite da conoscere: dal 15 aprile 2026 il NIST analizza in dettaglio solo una parte delle nuove CVE, cioè quelle nel catalogo KEV, quelle dei software usati dal governo federale degli Stati Uniti e quelle dei software critici ([annuncio del NIST](https://www.nist.gov/news-events/news/2026/04/nist-updates-nvd-operations-address-record-cve-growth)). Una CVE senza analisi non ha l'elenco delle versioni interessate, quindi Vedetta non può collegarla al programma installato. Le vulnerabilità del catalogo KEV restano coperte.

## Cosa esce dal PC

- L'elenco dei programmi non lascia il computer.
- All'NVD arriva il nome del prodotto da cercare (per esempio `cpe:2.3:a:7-zip:7-zip`), senza versione e senza nome del computer.
- A EPSS arrivano gli identificativi delle CVE che riguardano il PC.
- A endoflife.date arriva il nome del prodotto (windows, office, python, nodejs).
- Il catalogo KEV si scarica intero.
- La cronologia di Windows Update e lo storico dei controlli restano nella cartella di Vedetta sul PC.
- Non c'è telemetria. La chiave API dell'NVD resta sul PC, cifrata con l'account di Windows (Electron `safeStorage`, cioè DPAPI), e la finestra dell'app non la vede mai.

## Installazione

Le versioni pronte sono nella pagina [Releases](https://github.com/andreacampagna-dev/Vedetta/releases):

- `Vedetta-Setup-1.1.1.exe` installa l'app per il tuo utente, senza diritti di amministratore;
- `Vedetta-1.1.1-portable.exe` si avvia senza installazione.

Chi ha la 1.0 installa la 1.1 sopra: impostazioni, chiave dell'NVD e rischi accettati restano. Lo storico parte dal primo controllo fatto con la 1.1.

I file non sono firmati con un certificato di firma del codice, quindi Windows SmartScreen può mostrare "Windows ha protetto il PC": si prosegue con "Ulteriori informazioni" e "Esegui comunque".

Per vedere e installare gli aggiornamenti serve il modulo PowerShell `Microsoft.WinGet.Client`. Se manca, Vedetta lo segnala e lo installa per il tuo utente da PowerShell Gallery con un pulsante nelle impostazioni.

## Com'è fatta

```
collector/        script PowerShell 5.1: programmi installati, aggiornamenti WinGet,
                  cronologia di Windows Update, installazione
electron/         lato Electron: avvio, finestra, download con cache, impostazioni,
                  storico, salvataggio di PDF e CSV
src/lib/          logica condivisa: catalogo, confronto delle versioni, valutazione,
                  verdetto, cronologia degli aggiornamenti, storico, esportazione
src/sections/     le sezioni della finestra, in Svelte 5
src/components/   i pezzi dell'interfaccia
src/demo/         il PC inventato e i dati registrati della prova
tests/            test della logica sui record reali di tests/fixtures
e2e/              test dell'interfaccia con Playwright
```

La finestra non ha accesso al computer: chiede tutto al lato Electron attraverso un preload isolato, con una funzione per ogni richiesta. I file PDF e CSV si salvano solo dove sceglie l'utente, nella finestra di salvataggio di Windows; lo storico viene controllato campo per campo sia quando arriva dalla finestra sia quando si legge dal disco. Il lato Electron controlla ogni argomento, esegue solo i suoi script con percorsi fissi e contatta solo NVD, CISA (e la sua copia su GitHub), FIRST ed endoflife.date, con indirizzi costruiti da valori controllati.

Le altre protezioni della finestra: pagina servita dal protocollo `app://vedetta` con Content Security Policy rigida (la pagina non può connettersi a niente), `contextIsolation` e `sandbox` attivi, Node.js spento, navigazione bloccata, nuove finestre rifiutate, permessi del browser negati, link esterni aperti solo verso una lista di siti noti.

L'interfaccia è descritta in [DESIGN.md](DESIGN.md).

## Sviluppo

Serve Node.js 22.18 o successivo.

```
npm install
npm run dev        # l'interfaccia nel browser, in modalità prova
npm run app        # l'app Electron (fuori da Windows parte in modalità prova)
npm run lint       # oxlint e controllo dei tipi
npm test           # test della logica
npm run e2e        # test dell'interfaccia
npm run app:win    # installer e .exe portatile, su Windows
```

Su Windows `VEDETTA_DEMO=1` avvia l'app in modalità prova anche lì.

Tre workflow di GitHub Actions accompagnano ogni modifica:

- **Checks**: lint, tipi, test, build e test dell'interfaccia;
- **Windows**: esegue gli script PowerShell su una macchina Windows di GitHub, controlla il loro risultato con il codice dell'app e crea l'installer; con un tag `v*` pubblica la release;
- **Deploy to GitHub Pages**: pubblica la prova nel browser.

## English summary

Vedetta is a Windows desktop app (Electron, Svelte 5, TypeScript) that lists installed programs from the registry, checks updates with the WinGet PowerShell module and rates each program against public vulnerability data: the CISA KEV catalog, NVD (with local evaluation of CPE configurations against the installed version), FIRST EPSS and endoflife.date. A program is "critical" when its installed version has a known exploited vulnerability. Only programs whose NVD product name was verified on a real record are rated; the others are shown as not assessable rather than guessed. Version 1.1 adds a sidebar with sections, the Windows Update history read through the Windows Update Agent COM API (security updates recognized by their WSUS classification GUID, or by the Get-HotFix list when the history lacks it; failed installs with their HRESULT), a local history of checks with a chart and a change log, bulk WinGet updates, PDF reports and CSV export. Downloads are cached and NVD requests are spaced to respect its rate limits. The window is sandboxed and never sees the optional NVD API key, which is encrypted with Electron safeStorage. A browser demo with an invented PC and recorded real data runs on GitHub Pages.

## Licenza

Codice con licenza [MIT](LICENSE). Caratteri Atkinson Hyperlegible Next e Mono con licenza SIL Open Font License. I dati di NVD e CISA sono opere del governo degli Stati Uniti; i dati di endoflife.date sono rilasciati con licenza MIT.
