# Vedetta: direzione visiva

Questo file descrive le scelte di design dell'app. Ogni scelta ha il suo motivo scritto accanto.

## Lettura del progetto

Vedetta è un controllo di sicurezza per un singolo PC Windows, pensato per chi lo usa: una persona tecnica o no, anche durante una demo davanti a un cliente. Va letto così:

> Applicazione desktop di controllo per il proprietario di un PC, con il linguaggio di una vedetta che guarda l'orizzonte al tramonto: prima il verdetto in parole semplici, poi i dettagli a richiesta. Quadranti: ENERGY 2 / RHYTHM 2 / MOTION 1.

- **ENERGY 2**: la schermata deve dire subito come sta il PC, con una frase grande e chiara. Non è un'app che deve stupire.
- **RHYTHM 2**: poche composizioni che tornano (verdetto, elenco con scheda accanto, schede della panoramica, grafico con elenco degli eventi), coerenti tra loro; ogni sezione cambia solo dove il contenuto lo chiede.
- **MOTION 1**: solo stati di hover e focus, la barra di avanzamento del controllo e la comparsa del messaggio dopo un'azione, che servono a capire cosa sta succedendo. Nessuna animazione d'ingresso, nemmeno per il menu delle sezioni sul telefono.

## Identità

- **Nome**: Vedetta, la sentinella che guarda l'orizzonte e avvisa quando vede arrivare qualcosa.
- **Voce**: frasi brevi e dichiarative, come il rapporto di una vedetta. Prima cosa succede, poi cosa fare. "Windows e 3 programmi vanno aggiornati subito." "Ha una vulnerabilità già sfruttata dagli attaccanti."
- **Motivo ricorrente: l'orizzonte.** Ogni programma installato è un segno verticale su una linea d'orizzonte, con il suo riflesso sotto. L'altezza e il colore dicono il livello di rischio: i problemi spuntano come alberi di una nave. Lo stesso disegno è nell'icona, dove il segno giallo è il problema avvistato. Serve a vedere in un colpo d'occhio quanti problemi ci sono e quanto sono gravi rispetto a tutto il resto.

## Colori

Tre colori di base più un accento. I colori di rischio sono una scala funzionale, sempre accompagnata da una parola, mai da soli.

| Nome | Chiaro | Scuro | A cosa serve |
| --- | --- | --- | --- |
| Notte | `#122E36` | `#E6EEEC` | Testo, titoli e anello del focus: il blu profondo del mare la sera |
| Bruma | `#EEF3F2` | `#0E1F24` | Sfondo dell'app, la foschia sull'acqua |
| Carta | `#FFFFFF` | `#152A30` | Pannelli e righe dell'elenco |
| Vedetta | `#0E6B62` | `#5FC2B4` | Azioni principali e stato "In regola": il colore del marchio dice anche che va tutto bene |
| Faro (accento) | `#F2B544` | `#F2B544` | Solo la luce sopra il segno più urgente dell'orizzonte, e l'icona. È l'unica luce calda dell'interfaccia |

Bordi dei campi e dei pulsanti secondari: `#748986` nel tema chiaro e `#5D7880` nello scuro, almeno 3:1 sullo sfondo.

Scala del rischio (colore del testo e dei segni, su Carta e su Bruma):

| Livello | Chiaro | Scuro | Forma sull'orizzonte |
| --- | --- | --- | --- |
| Critico | `#B42318` | `#FF8A7A` | segno più alto |
| Alto | `#B54708` | `#F7A35C` | |
| Medio | `#8A6100` | `#E3BE5B` | |
| Basso | `#475467` | `#AEB8C7` | |
| In regola | `#0E6B62` | `#5FC2B4` | segno più basso |
| Non valutabile | `#5B6478` | `#98A2B3` | segno tratteggiato |

Il rosso, l'arancio e l'ocra sono una sola famiglia: l'allarme. Il blu ardesia e il grigio dicono "niente di grave" e "non so". Ogni coppia di testo e sfondo è stata misurata in tutti e due i temi.

Il grafico dello storico non usa i tre colori dell'allarme uno sopra l'altro: rosso e arancio, a contatto, sono troppo vicini anche per chi vede tutti i colori (misurati con il validatore della skill dataviz). Usa la forma "enfasi": i problemi critici pieni, alti e medi insieme come un velo caldo sopra.

| Colore del grafico | Chiaro | Scuro | Perché |
| --- | --- | --- | --- |
| Critici | `#B42318` | `#F26D63` | Nello scuro un passo più profondo del rosso del testo, per stare nella fascia di luminosità dei grafici |
| Alti e medi | `#DFA77A` | `#9A6644` | Velo di contesto: separato dal rosso anche per daltonismo; sotto 3:1 nel chiaro, quindi i numeri sono anche nella tabella e nella descrizione |

## Caratteri

- **Atkinson Hyperlegible Next** per tutta l'interfaccia. È stato disegnato per il Braille Institute per essere leggibile anche da chi vede poco: Vedetta deve farsi capire da chiunque.
- **Atkinson Hyperlegible Mono** per versioni, build di Windows e identificativi CVE. Distingue 0 da O e 1 da l, che in una stringa come `CVE-2025-0411` o `10.0.26200.10185` contano.
- Scala: 13, 15 (testo), 17, 22, 32 (verdetto). Peso 400 per il testo, 650 per le etichette, 750 per il verdetto.
- Niente maiuscolo spaziato: le etichette sono in maiuscolo/minuscolo normale.

## Forme e spazi

- Raggio 6 px per pulsanti e campi, 10 px per i pannelli. Niente forme a pillola.
- Ombra solo su ciò che sta sopra la pagina: i dialoghi e il messaggio dopo un'azione. L'elenco e i pannelli sono piatti, separati da linee sottili.
- Spaziatura su base 4 px. Il verdetto ha molto respiro (è il punto focale), l'elenco è denso (va scorso).
- Le righe dell'elenco non hanno strisce o segni colorati: il livello lo dicono il titolo del gruppo, la legenda sotto l'orizzonte e la scheda.

## Composizione

1. **Barra laterale** (dagli 880 pixel in su): icona e nome, le sezioni con accanto quello che contengono adesso (il segno del verdetto, quanti programmi sono da sistemare, il livello di Windows), poi l'ultimo controllo e "Controlla di nuovo", sempre nello stesso posto. Sotto gli 880 pixel le sezioni passano in un menu che si apre dal pulsante "Sezioni".
2. **Panoramica**: il verdetto con l'orizzonte e la legenda (unico punto focale), poi tre schede: cosa sistemare per primo con l'azione accanto, Windows in breve, i problemi aperti con il confronto e una piccola linea degli ultimi giorni.
3. **Programmi**: ricerca, ordine, filtri per livello (sono indirizzi, così la legenda della panoramica porta allo stesso elenco filtrato), i gruppi dal più urgente e la scheda a destra dai 1240 pixel in su, in una finestra di dialogo sotto.
4. **Windows**: la cronologia di Windows Update per mese, filtrata per tipo e per esito, accanto alla scheda di Windows. È la stessa composizione elenco più scheda dei programmi.
5. **Storico**: il periodo, il grafico dei problemi aperti e l'elenco di cosa è cambiato, giorno per giorno.
6. **Impostazioni** e **Come funziona**: pannelli in colonna, larghi al massimo 820 pixel perché sono da leggere; da 1500 pixel in su si dispongono su due colonne.

La pagina occupa tutta la finestra, anche a schermo intero: la scheda accanto agli elenchi cresce fino a un terzo della larghezza, e da 1560 pixel le tre schede della panoramica stanno su una riga. Solo oltre i 2000 pixel di contenuto (uno schermo ultrawide) la pagina smette di allargarsi e resta al centro, perché righe più lunghe non si leggono.

Ogni sezione comincia con il suo titolo (dove va il focus quando ci si arriva) e le azioni che le appartengono a destra: "Salva il rapporto in PDF" nella panoramica, "Aggiorna tutti con WinGet" ed "Esporta in CSV" nei programmi, "Apri Windows Update" in Windows.

## Il grafico dello storico

È l'orizzonte nel tempo: una colonna per giorno di controllo (per settimana oltre i 120 giorni), alta quanto i problemi aperti, appoggiata sulla stessa linea dell'orizzonte. Sotto la linea, per ogni giorno, il segno del verdetto con l'altezza e il colore che ha nel resto dell'app. Colonne larghe al massimo 24 pixel con l'estremità arrotondata e il piede dritto, griglia a linee sottili, il valore scritto solo sull'ultima colonna, legenda sopra. Il passaggio del mouse mostra il giorno con il dettaglio per livello; da tastiera si entra nel grafico con Tab e si leggono i giorni con le frecce. Sotto, "I numeri del grafico in tabella" ha tutti i valori.

## Rapporto stampato

Il rapporto in PDF (o stampato dal browser) ha un suo impaginato: nero su bianco qualunque sia il tema, il verdetto, Windows con l'ultimo aggiornamento di sicurezza, la tabella di cosa sistemare con cosa fare, i rischi accettati, gli altri programmi e le fonti con le versioni dei dati.

## Tema

L'app segue il tema chiaro o scuro di Windows, e nelle impostazioni si può scegliere a mano. Non c'è un motivo per imporre il tema scuro a uno strumento che si usa di giorno, in ufficio, anche su un proiettore.

## Accessibilità

- Contrasto almeno 4,5:1 per il testo normale e 3:1 per il testo grande e per i bordi dei controlli.
- Il livello di rischio non è mai affidato al solo colore: c'è sempre la parola.
- Focus visibile su ogni controllo (anello di 2 px nel colore Notte, con stacco dall'elemento).
- Tutto si usa da tastiera: Tab, Invio, Esc chiude dialoghi, scheda e menu delle sezioni. Il primo Tab mostra "Vai al contenuto".
- Cambiando sezione il focus va sul titolo della sezione, e il tasto Indietro del browser torna alla sezione prima.
- L'orizzonte è un'immagine con una descrizione per i lettori di schermo; le scelte si fanno nell'elenco.
- Il grafico dello storico ha una descrizione, un cursore da tastiera che legge ogni giorno a parole e la tabella con tutti i numeri.
- Con "riduci animazioni" attivo non si muove niente.
