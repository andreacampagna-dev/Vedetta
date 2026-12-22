# Vedetta: direzione visiva

Questo file descrive le scelte di design dell'app. Ogni scelta ha il suo motivo scritto accanto.

## Lettura del progetto

Vedetta è un controllo di sicurezza per un singolo PC Windows, pensato per chi lo usa: una persona tecnica o no, anche durante una demo davanti a un cliente. Va letto così:

> Applicazione desktop di controllo per il proprietario di un PC, con il linguaggio di una vedetta che guarda l'orizzonte al tramonto: prima il verdetto in parole semplici, poi i dettagli a richiesta. Quadranti: ENERGY 2 / RHYTHM 2 / MOTION 1.

- **ENERGY 2**: la schermata deve dire subito come sta il PC, con una frase grande e chiara. Non è un'app che deve stupire.
- **RHYTHM 2**: tre composizioni diverse (verdetto, elenco, scheda di dettaglio), coerenti tra loro.
- **MOTION 1**: solo stati di hover e focus, la barra di avanzamento del controllo e la comparsa del messaggio dopo un'azione, che servono a capire cosa sta succedendo. Nessuna animazione d'ingresso.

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

1. **Barra in alto**: icona e nome, quando è stato fatto l'ultimo controllo, "Come funziona", "Impostazioni", "Controlla di nuovo".
2. **Verdetto**: una frase grande, una riga di contesto, l'orizzonte e la legenda, che porta ai gruppi. È l'unico punto focale della schermata.
3. **Elenco**: programmi raggruppati per livello, dal più urgente. Ogni riga dice nome, motivo in una frase, versione installata e versione disponibile.
4. **Scheda**: a destra dai 1100 pixel in su, sopra l'elenco nelle finestre strette, con i dettagli: CVE, punteggi CVSS ed EPSS, catalogo KEV, fine supporto, fonti con i link e come è stato valutato il programma.

## Tema

L'app segue il tema chiaro o scuro di Windows, e nelle impostazioni si può scegliere a mano. Non c'è un motivo per imporre il tema scuro a uno strumento che si usa di giorno, in ufficio, anche su un proiettore.

## Accessibilità

- Contrasto almeno 4,5:1 per il testo normale e 3:1 per il testo grande e per i bordi dei controlli.
- Il livello di rischio non è mai affidato al solo colore: c'è sempre la parola.
- Focus visibile su ogni controllo (anello di 2 px nel colore Notte, con stacco dall'elemento).
- Tutto si usa da tastiera: Tab, Invio, Esc chiude dialoghi e scheda.
- L'orizzonte è un'immagine con una descrizione per i lettori di schermo; le scelte si fanno nell'elenco.
- Con "riduci animazioni" attivo non si muove niente.
