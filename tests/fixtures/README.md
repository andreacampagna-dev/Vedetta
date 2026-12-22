# Dati di prova

Questi file servono ai test e alla modalità prova nel browser. Sono dati veri, copiati il 22 dicembre 2026, ma sono solo una piccola parte dei cataloghi.

- `nvd/`: record originali dell'NVD (formato API 2.0), presi dal mirror pubblico [fkie-cad/nvd-json-data-feeds](https://github.com/fkie-cad/nvd-json-data-feeds), che copia i dati dell'NVD senza modificarli. Sono i record su cui è stato controllato il catalogo dei programmi (`src/lib/catalog.ts`, campo `verifiedWith`) più le CVE usate nella prova.
- `kev-subset.json`: le voci del catalogo [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) versione 2026.12.18 che riguardano i record della cartella `nvd/`. L'intestazione (versione, data, conteggio) è quella del file originale, tranne `count`, che qui conta solo le voci copiate.
- `eol/`: le date di fine supporto trascritte a mano dalle pagine di [endoflife.date](https://endoflife.date) (windows, python, nodejs, office) e dalla documentazione ufficiale di Python e Node.js, nel formato dell'API v1. L'API non era raggiungibile dall'ambiente in cui è stato scritto il progetto: per non inventare niente il campo `name` ripete l'etichetta mostrata sul sito, e dove una data non era verificabile il valore è `null`.

L'NVD e la CISA pubblicano questi dati come opere del governo degli Stati Uniti, senza copyright. I dati di endoflife.date sono rilasciati con licenza MIT.

Per rigenerare i dati della prova nel browser (`src/demo/snapshot.json`) da questi file:

```
node scripts/demo-snapshot.ts
```
