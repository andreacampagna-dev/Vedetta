import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { checkDemo, detail, noSidewaysScroll, open, row, verdictTitle } from './helpers'

test('first start explains what happens and what leaves the PC', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Panoramica')
  await expect(verdictTitle(page)).toHaveText('Vedetta non ha ancora controllato questo PC.')
  await expect(page.getByText("all'NVD arriva solo il nome dei prodotti da cercare")).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Modalità prova' })).toContainText('Il PC è inventato e non è il tuo computer')
  // Before the first check there is only one way to start it
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toHaveCount(0)
})

test('a check ends with the verdict, the horizon and what to fix first', async ({ page }) => {
  await checkDemo(page)
  await expect(verdictTitle(page)).toHaveText('Windows e 3 programmi vanno aggiornati subito.')
  await expect(page.getByRole('img', { name: /Orizzonte di 24 elementi: critico 4, alto 4, medio 1/ })).toBeVisible()
  // The print layout repeats it, hidden: the one on screen is in the page
  await expect(page.locator('main').getByText("Nella prova nel browser l'EPSS non viene scaricato.")).toBeVisible()

  const todo = page.getByRole('region', { name: 'Da sistemare' })
  await expect(todo.getByRole('link')).toHaveText(['WinRAR', 'Adobe Acrobat e Reader', 'Windows', '7-Zip', 'VLC media player', 'Tutti i 9 problemi nella sezione Programmi'])
  await expect(todo.getByRole('button', { name: 'Aggiorna tutti con WinGet (6)' })).toBeVisible()

  const windows = page.getByRole('region', { name: 'Windows', exact: true })
  await expect(windows).toContainText('Windows 11 Pro 25H2, build 26200.9711')
  await expect(windows).toContainText('14 ottobre 2026, KB5127648')
  await expect(windows).toContainText('Un aggiornamento non si è installato: KB5132061 (2 tentativi).')

  const trend = page.getByRole('region', { name: 'Problemi aperti', exact: true })
  await expect(trend).toContainText('9')
  await expect(trend).toContainText('Come il 17 dicembre 2026.')
})

test('the legend opens the list filtered to its level', async ({ page }) => {
  await checkDemo(page)
  await page.getByRole('link', { name: '8 in regola' }).click()
  await expect(page).toHaveURL(/#programmi\/ok$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Programmi')
  await expect(page.locator('#gruppo-ok')).toBeVisible()
  await expect(page.locator('#gruppo-critico')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /In regola 8/ })).toHaveAttribute('aria-current', 'true')
  await page.getByRole('link', { name: /Tutti 24/ }).click()
  await expect(page.locator('button.row')).toHaveCount(24)
})

test('a program chosen in the Panoramica opens in the list', async ({ page }) => {
  await checkDemo(page)
  await page.getByRole('region', { name: 'Da sistemare' }).getByRole('link', { name: '7-Zip' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Programmi')
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('7-Zip 23.01 (x64)')
})

test('the details show the KEV facts with their sources', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Programmi')
  await row(page, '7-Zip').click()
  const panel = detail(page)
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('7-Zip 23.01 (x64)')
  await expect(panel).toContainText('Ha una vulnerabilità già sfruttata dagli attaccanti (CVE-2025-0411).')
  await expect(panel).toContainText('Nel catalogo KEV dal 6 febbraio 2025.')
  await expect(panel.getByRole('link', { name: 'CVE-2025-0411' }).first()).toHaveAttribute('href', 'https://nvd.nist.gov/vuln/detail/CVE-2025-0411')
  await expect(panel).toContainText('Versione con le correzioni')
  await expect(panel).toContainText('24.09')
})

test('end of support is explained with its date', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Programmi')
  await row(page, 'Python').click()
  const panel = detail(page)
  await expect(panel).toContainText('La versione 3.8 non riceve più aggiornamenti dal 7 ottobre 2024.')
  await expect(panel).toContainText("L'ultima uscita di questo ramo è la 3.8.20.")
  await expect(panel.getByRole('link', { name: 'Date su endoflife.date' })).toHaveAttribute('href', 'https://endoflife.date/python')
  await expect(panel).toContainText('WinGet non ha un aggiornamento per questo programma')
  await expect(row(page, 'Python')).toContainText('3.8.10')
  await expect(row(page, 'Python')).not.toContainText('3.8.10150')
})

test('updating a program with WinGet checks again and lands in the history', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Programmi')
  await row(page, '7-Zip').click()
  await detail(page).getByRole('button', { name: 'Aggiorna 7-Zip' }).click()
  const dialog = page.getByRole('dialog', { name: 'Aggiornare 7-Zip?' })
  await expect(dialog).toContainText("l'aggiornamento è simulato")
  await dialog.getByRole('button', { name: 'Aggiorna 7-Zip' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: 'è aggiornato' })).toHaveText('7-Zip è aggiornato.', { timeout: 20_000 })
  await expect(page.locator('#gruppo-ok')).toContainText('7-Zip 25.01 (x64)')
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('7-Zip 25.01 (x64)')

  await open(page, 'Panoramica')
  await expect(verdictTitle(page)).toHaveText('Windows e 2 programmi vanno aggiornati subito.')
  await open(page, 'Storico')
  const events = page.getByRole('region', { name: 'Cosa è cambiato' })
  await expect(events).toContainText('7-Zip aggiornato con WinGet alla versione 25.01.')
  await expect(events).toContainText('7-Zip passa dalla versione 23.01 alla 25.01.')
  await expect(events).toContainText('7-Zip non è più a livello critico')
})

test('"Aggiorna tutti" updates the WinGet programs one after the other', async ({ page }) => {
  await checkDemo(page)
  await page.getByRole('button', { name: 'Aggiorna tutti con WinGet (6)' }).click()
  const dialog = page.getByRole('dialog', { name: 'Aggiornare 6 programmi?' })
  await expect(dialog.getByRole('listitem').filter({ hasText: '→' })).toHaveCount(6)
  await expect(dialog).toContainText('VLC media player')
  await dialog.getByRole('button', { name: 'Aggiorna 6 programmi' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'aggiornati' })).toHaveText('6 programmi aggiornati.', { timeout: 30_000 })
  await expect(verdictTitle(page)).toHaveText('Windows va aggiornato subito.')
  await expect(page.getByRole('button', { name: /Aggiorna tutti con WinGet/ })).toHaveCount(0)
})

test('an accepted risk leaves the verdict until it is cancelled in the settings', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Programmi')
  await row(page, 'WinRAR').click()
  await detail(page).getByRole('button', { name: 'Accetto il rischio' }).click()
  const dialog = page.getByRole('dialog', { name: 'Accetti il rischio per WinRAR?' })
  await expect(dialog).toContainText('già sfruttata dagli attaccanti')
  await dialog.getByRole('radio', { name: /^7 giorni/ }).check()
  await dialog.getByLabel('Motivo (facoltativo)').fill('Serve al vecchio gestionale')
  await dialog.getByRole('button', { name: 'Accetto il rischio' }).click()

  await expect(page.locator('#gruppo-accepted')).toContainText('WinRAR 7.11 (64-bit)')
  await expect(page.locator('#gruppo-accepted')).toContainText('Critico, accettato fino al')
  await expect(detail(page)).toContainText('Serve al vecchio gestionale')
  await open(page, 'Panoramica')
  await expect(verdictTitle(page)).toHaveText('Windows e 2 programmi vanno aggiornati subito.')

  await open(page, 'Impostazioni')
  const accepted = page.getByRole('region', { name: 'Rischi accettati' })
  await expect(accepted).toContainText('Serve al vecchio gestionale')
  await accepted.getByRole('button', { name: "Annulla l'accettazione di WinRAR 7.11 (64-bit)" }).click()
  await expect(accepted).toContainText('Nessuno.')
  await open(page, 'Panoramica')
  await expect(verdictTitle(page)).toHaveText('Windows e 3 programmi vanno aggiornati subito.')
  await open(page, 'Storico')
  await expect(page.getByRole('region', { name: 'Cosa è cambiato' })).toContainText('WinRAR torna nel verdetto')
})

test('Windows: the update history, the failed update and Windows Update', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Windows')
  const history = page.getByRole('region', { name: 'Aggiornamenti installati' })
  await expect(history).toContainText('14 ottobre 2026, KB5127648')
  await expect(history).toContainText('KB5132061 non si è installato: 2 tentativi, l\'ultimo il 12 novembre 2026, codice 0x800F0993.')
  await expect(history.getByRole('link', { name: 'Note di Microsoft su KB5132061' }).first()).toHaveAttribute('href', 'https://support.microsoft.com/help/5132061')

  // Security first; the other kinds one click away
  await expect(history.getByRole('region', { name: 'novembre 2026' }).getByRole('listitem')).toHaveCount(2)
  await history.getByRole('radio', { name: /Antivirus 15/ }).check()
  await expect(history.getByRole('region', { name: 'dicembre 2026' })).toContainText('KB2267602')
  await history.getByRole('radio', { name: /Tutti 21/ }).check()
  await history.getByRole('checkbox', { name: 'Solo quelli non riusciti' }).check()
  await expect(history.getByRole('listitem')).toHaveCount(2)

  const status = page.getByRole('complementary', { name: 'Stato di Windows' })
  await expect(status).toContainText('Build con le correzioni')
  await expect(status).toContainText('10.0.26200.10185')
  await page.getByRole('button', { name: 'Apri Windows Update' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Windows Update' })).toHaveText(
    'Nella prova nel browser Windows Update non si apre: sul PC vero si apre la pagina delle Impostazioni.'
  )
})

test('the history: chart, table, events and periods', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Storico')
  await expect(page.getByText('Storico di prova: i controlli prima di oggi sono inventati come il PC')).toBeVisible()
  await page.getByRole('radio', { name: 'Tutto', exact: true }).check()
  const chart = page.getByRole('region', { name: 'Problemi aperti dopo ogni controllo' })
  await expect(chart.getByRole('img', { name: /Problemi aperti per giorno di controllo, dal 19 ottobre 2026/ })).toBeVisible()

  await chart.getByText('I numeri del grafico in tabella').click()
  const rows = chart.getByRole('table').getByRole('row')
  await expect(rows.nth(1)).toContainText('19 ottobre 2026')
  await expect(rows.nth(1)).toContainText('4 programmi vanno aggiornati subito.')

  // The keyboard reads the chart day by day
  const slider = chart.getByRole('slider', { name: 'Giorno del grafico' })
  await slider.focus()
  await page.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', /^19 ottobre 2026: 9 problemi aperti \(4 critici, 4 alti, 1 medio\)\. Verdetto critico\.$/)

  const events = page.getByRole('region', { name: 'Cosa è cambiato' })
  await expect(events).toContainText('Google Chrome passa al livello critico. Ha una vulnerabilità già sfruttata dagli attaccanti (CVE-2026-125350).')
  await events.getByRole('radio', { name: /Azioni in Vedetta/ }).check()
  await expect(events.getByRole('listitem')).toHaveCount(1)
  await expect(events).toContainText('Notepad++ aggiornato con WinGet alla versione 8.8.9.')
})

test('a PC never checked starts its history with the first check', async ({ page }) => {
  await page.goto('/?scenario=nuovo#storico')
  await expect(page.getByText('Lo storico comincia con il primo controllo')).toBeVisible()
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toBeEnabled({ timeout: 20_000 })
  await expect(page.getByRole('region', { name: 'Cosa è cambiato' })).toContainText('Primo controllo con Vedetta: 23 programmi.')
})

test('the list can be searched, filtered and sorted, and saved as CSV', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Programmi')
  const search = page.getByRole('searchbox', { name: 'Cerca un programma' })
  await search.fill('mozilla')
  await expect(page.locator('button.row')).toHaveCount(1)
  await search.fill('nessun programma così')
  await expect(page.getByText('Nessun programma corrisponde a «nessun programma così».')).toBeVisible()
  await page.getByRole('button', { name: 'Cancella la ricerca' }).click()
  await expect(page.locator('button.row')).toHaveCount(24)

  await page.getByLabel('Ordine nei gruppi').selectOption('nome')
  await expect(page.locator('#gruppo-critico button.row')).toHaveText([/7-Zip/, /Adobe Acrobat/, /Windows 11/, /WinRAR/])

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Esporta in CSV' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^Vedetta programmi \d{4}-\d{2}-\d{2}\.csv$/)
  const text = readFileSync(await file.path(), 'utf8')
  expect(text.startsWith('\uFEFFNome;Editore;Versione installata;')).toBe(true)
  expect(text).toContain('7-Zip 23.01 (x64);Igor Pavlov;23.01;23.01;Critico;')
  expect(text.trim().split('\r\n')).toHaveLength(25)
})

test('the report prints with its own layout', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => document.body.setAttribute('data-printed', 'yes')
  })
  await checkDemo(page)
  await page.getByRole('button', { name: 'Salva il rapporto in PDF' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes')
  await expect(page.getByRole('status').filter({ hasText: 'PDF' })).toHaveText('Per un PDF scegli «Salva come PDF» nella finestra di stampa.')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { name: 'Rapporto di Vedetta' })).toBeVisible()
  await expect(page.locator('.shell')).toBeHidden()
})

test('a blocked PowerShell shows the reason and the technical details', async ({ page }) => {
  await page.goto('/?scenario=error')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(verdictTitle(page)).toHaveText('Il controllo non è partito.')
  await expect(page.getByText('Un criterio di Windows impedisce di eseguire gli script PowerShell di Vedetta.')).toBeVisible()
  await page.getByText('Dettagli tecnici').click()
  await expect(page.locator('pre')).toContainText('running scripts is disabled')
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible()
  await open(page, 'Programmi')
  await expect(page.getByText("L'ultimo controllo non è partito")).toBeVisible()
})

test('when NVD and Windows Update do not answer nothing is called In regola', async ({ page }) => {
  await checkDemo(page, 'offline')
  await expect(page.locator('main').getByText("Per 2 prodotti i dati dell'NVD non sono arrivati: riprova più tardi.")).toBeVisible()
  await expect(page.locator('main').getByText('La cronologia di Windows Update non è arrivata')).toBeVisible()
  await open(page, 'Programmi')
  await expect(page.locator('#gruppo-na')).toContainText('VLC media player')
  await expect(row(page, 'VLC')).toContainText("Non sono riuscito a scaricare le sue vulnerabilità dall'NVD. È disponibile la versione 3.0.21.")
  await open(page, 'Windows')
  await expect(page.getByText('La cronologia di Windows Update non è stata letta in questo controllo.')).toBeVisible()
})

test('settings and the guide are sections of their own', async ({ page }) => {
  await checkDemo(page)
  await open(page, 'Impostazioni')
  await page.getByLabel('Scuro').check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByLabel('Chiaro').check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  const auto = page.getByRole('checkbox', { name: /Controlla da solo quando apro Vedetta/ })
  await auto.check()
  await expect(auto).toBeChecked()

  await page.getByLabel('Chiave API', { exact: true }).fill('non valida')
  await page.getByRole('button', { name: 'Salva la chiave' }).click()
  await expect(page.getByText('La chiave non ha il formato di una chiave API NVD.')).toBeVisible()
  // An obviously fake key with the right shape: the demo keeps nothing
  await page.getByLabel('Chiave API', { exact: true }).fill('00000000-0000-4000-8000-000000000000')
  await page.getByRole('button', { name: 'Salva la chiave' }).click()
  await expect(page.getByText('Una chiave è salvata.')).toBeVisible()
  await page.getByRole('button', { name: 'Rimuovi la chiave' }).click()
  await expect(page.getByText('Chiave rimossa.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Codice sorgente su GitHub' })).toHaveAttribute('href', 'https://github.com/andreacampagna-dev/Vedetta')

  await open(page, 'Come funziona')
  await expect(page.getByText('Dal 15 aprile 2026 il NIST analizza in dettaglio solo una parte delle nuove vulnerabilità')).toBeVisible()
  await expect(page.getByText('Lo storico resta su questo PC')).toBeVisible()
  // The browser's back button returns to the section before
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Impostazioni')
})

test('everything works from the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Controlla il PC' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toBeEnabled({ timeout: 20_000 })

  // A section link moves the focus to the title of the section
  await page.getByRole('navigation', { name: 'Sezioni' }).getByRole('link', { name: /^Programmi/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Programmi' })).toBeFocused()

  await page.getByRole('link', { name: /Non valutabili 5/ }).focus()
  await page.keyboard.press('Tab')
  await expect(row(page, 'Windows 11')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(row(page, 'WinRAR')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('WinRAR 7.11 (64-bit)')

  // The focus ring is drawn
  const outline = await row(page, 'WinRAR').evaluate(element => getComputedStyle(element).outlineStyle)
  expect(outline).toBe('solid')
})

test('a full screen window is used to the edge', async ({ page }) => {
  await page.setViewportSize({ width: 1914, height: 1040 })
  await checkDemo(page)
  const main = await page.locator('main').boundingBox()
  expect(main?.x).toBe(240)
  expect(main?.width).toBe(1914 - 240)
  // The three cards of the Panoramica stand on one row
  const tops = await Promise.all(
    ['Da sistemare', 'Windows', 'Problemi aperti'].map(async name => (await page.getByRole('region', { name, exact: true }).boundingBox())?.y)
  )
  expect(new Set(tops).size).toBe(1)
  await noSidewaysScroll(page)
})

test('on a phone the sections are in a drawer and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await checkDemo(page)
  await noSidewaysScroll(page)

  const menu = page.getByRole('button', { name: 'Sezioni' })
  await menu.click()
  const drawer = page.getByRole('dialog', { name: 'Sezioni di Vedetta' })
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()

  for (const section of ['Programmi', 'Windows', 'Storico', 'Impostazioni'] as const) {
    await menu.click()
    await drawer.getByRole('link', { name: section, exact: false }).first().click()
    await expect(drawer).toBeHidden()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(section)
    await noSidewaysScroll(page)
  }

  await menu.click()
  await drawer.getByRole('link', { name: /^Programmi/ }).click()
  await row(page, 'Node.js').click()
  const dialog = page.getByRole('dialog', { name: 'Node.js' })
  await expect(dialog).toContainText('Non riceve più aggiornamenti di sicurezza dal 30 aprile 2025.')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
