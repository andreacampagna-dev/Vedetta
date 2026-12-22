import { expect, test } from '@playwright/test'
import { checkDemo, detail, row } from './helpers'

test('first start explains what happens and what leaves the PC', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vedetta non ha ancora controllato questo PC.')
  await expect(page.getByText("all'NVD arriva solo il nome dei prodotti da cercare")).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Modalità prova' })).toContainText("L'elenco dei programmi è inventato")
})

test('a check ends with a verdict, the horizon and the groups', async ({ page }) => {
  await checkDemo(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Windows e 3 programmi vanno aggiornati subito.')
  await expect(page.getByRole('img', { name: /Orizzonte di 24 elementi: critico 4, alto 4, medio 1/ })).toBeVisible()

  const critical = page.locator('#gruppo-critico')
  await expect(critical.getByRole('heading')).toContainText('Critico 4')
  await expect(critical.locator('button.row')).toHaveText([/Windows 11 Pro 25H2/, /WinRAR/, /Adobe Acrobat/, /7-Zip/])
  await expect(row(page, 'Python')).toContainText('3.8.10')
  await expect(row(page, 'Python')).not.toContainText('3.8.10150')
  await expect(page.getByText('Nella prova nel browser l\'EPSS non viene scaricato.')).toBeVisible()
})

test('the legend jumps to its group', async ({ page }) => {
  await checkDemo(page)
  await page.getByRole('link', { name: '8 in regola' }).click()
  await expect(page).toHaveURL(/#gruppo-ok$/)
  await expect(page.locator('#gruppo-ok')).toBeInViewport()
})

test('the details show the KEV facts with their sources', async ({ page }) => {
  await checkDemo(page)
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
  await row(page, 'Python').click()
  const panel = detail(page)
  await expect(panel).toContainText('La versione 3.8 non riceve più aggiornamenti dal 7 ottobre 2024.')
  await expect(panel).toContainText("L'ultima uscita di questo ramo è la 3.8.20.")
  await expect(panel.getByRole('link', { name: 'Date su endoflife.date' })).toHaveAttribute('href', 'https://endoflife.date/python')
  await expect(panel).toContainText('WinGet non ha un aggiornamento per questo programma')
})

test('updating a program with WinGet checks the PC again', async ({ page }) => {
  await checkDemo(page)
  await row(page, '7-Zip').click()
  await detail(page).getByRole('button', { name: 'Aggiorna 7-Zip' }).click()
  const dialog = page.getByRole('dialog', { name: 'Aggiornare 7-Zip?' })
  await expect(dialog).toContainText("l'aggiornamento è simulato")
  await dialog.getByRole('button', { name: 'Aggiorna 7-Zip' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: 'è aggiornato' })).toHaveText('7-Zip è aggiornato.', { timeout: 20_000 })
  await expect(page.locator('#gruppo-ok')).toContainText('7-Zip 25.01 (x64)')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Windows e 2 programmi vanno aggiornati subito.')
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('7-Zip 25.01 (x64)')
})

test('an accepted risk leaves the verdict until it is cancelled', async ({ page }) => {
  await checkDemo(page)
  await row(page, 'WinRAR').click()
  await detail(page).getByRole('button', { name: 'Accetto il rischio' }).click()
  const dialog = page.getByRole('dialog', { name: 'Accetti il rischio per WinRAR?' })
  await expect(dialog).toContainText('già sfruttata dagli attaccanti')
  await dialog.getByRole('radio', { name: /^7 giorni/ }).check()
  await dialog.getByLabel('Motivo (facoltativo)').fill('Serve al vecchio gestionale')
  await dialog.getByRole('button', { name: 'Accetto il rischio' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Windows e 2 programmi vanno aggiornati subito.')
  await expect(page.locator('#gruppo-accepted')).toContainText('WinRAR 7.11 (64-bit)')
  await expect(page.locator('#gruppo-accepted')).toContainText('Critico, accettato fino al')
  await expect(detail(page)).toContainText('Serve al vecchio gestionale')

  await detail(page).getByRole('button', { name: "Annulla l'accettazione" }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Windows e 3 programmi vanno aggiornati subito.')
  await expect(page.locator('#gruppo-accepted')).toHaveCount(0)
})

test('Windows sends to Windows Update instead of WinGet', async ({ page }) => {
  await checkDemo(page)
  await row(page, 'Windows 11 Pro 25H2').click()
  const panel = detail(page)
  await expect(panel).toContainText('Build con le correzioni')
  await expect(panel).toContainText('10.0.26200.10185')
  await panel.getByRole('button', { name: 'Apri Windows Update' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Windows Update' })).toHaveText(
    'Nella prova nel browser Windows Update non si apre: sul PC vero si apre la pagina delle Impostazioni.'
  )
})

test('search filters the list and can be cleared', async ({ page }) => {
  await checkDemo(page)
  const search = page.getByRole('searchbox', { name: 'Cerca un programma' })
  await search.fill('mozilla')
  await expect(page.locator('button.row')).toHaveCount(1)
  await search.fill('nessun programma così')
  await expect(page.getByText('Nessun programma corrisponde a «nessun programma così».')).toBeVisible()
  await page.getByRole('button', { name: 'Cancella la ricerca' }).click()
  await expect(page.locator('button.row')).toHaveCount(24)
})

test('a blocked PowerShell shows the reason and the technical details', async ({ page }) => {
  await page.goto('/?scenario=error')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Il controllo non è partito.')
  await expect(page.getByText('Un criterio di Windows impedisce di eseguire gli script PowerShell di Vedetta.')).toBeVisible()
  await page.getByText('Dettagli tecnici').click()
  await expect(page.locator('pre')).toContainText('running scripts is disabled')
  await expect(page.getByRole('button', { name: 'Riprova' })).toBeVisible()
})

test('when NVD does not answer the programs are not called In regola', async ({ page }) => {
  await checkDemo(page, 'offline')
  await expect(page.getByText("Per 2 prodotti i dati dell'NVD non sono arrivati: riprova più tardi.")).toBeVisible()
  await expect(page.locator('#gruppo-na')).toContainText('VLC media player')
  await expect(row(page, 'VLC')).toContainText("Non sono riuscito a scaricare le sue vulnerabilità dall'NVD. È disponibile la versione 3.0.21.")
})

test('settings: theme, NVD key and the explanation dialog', async ({ page }) => {
  await checkDemo(page)
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  const settings = page.getByRole('dialog', { name: 'Impostazioni' })
  await settings.getByLabel('Scuro').check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await settings.getByLabel('Chiaro').check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await settings.getByLabel('Chiave API').fill('non valida')
  await settings.getByRole('button', { name: 'Salva la chiave' }).click()
  await expect(settings).toContainText('La chiave non ha il formato di una chiave API NVD.')
  // An obviously fake key with the right shape: the demo keeps nothing
  await settings.getByLabel('Chiave API').fill('00000000-0000-4000-8000-000000000000')
  await settings.getByRole('button', { name: 'Salva la chiave' }).click()
  await expect(settings).toContainText('Una chiave è salvata.')
  await settings.getByRole('button', { name: 'Rimuovi la chiave' }).click()
  await expect(settings).toContainText('Chiave rimossa.')
  await expect(settings.getByRole('link', { name: 'Codice sorgente su GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/andreacampagna-dev/Vedetta'
  )

  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()

  await page.getByRole('button', { name: 'Come funziona' }).click()
  const how = page.getByRole('dialog', { name: 'Come lavora Vedetta' })
  await expect(how).toContainText('Dal 15 aprile 2026 il NIST analizza in dettaglio solo una parte delle nuove vulnerabilità')
  await how.getByRole('button', { name: 'Chiudi' }).click()
  await expect(how).toBeHidden()
})

test('everything works from the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Controlla il PC' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toBeEnabled({ timeout: 20_000 })

  await page.getByRole('searchbox', { name: 'Cerca un programma' }).focus()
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

test('on a phone the details open over the list and close with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await checkDemo(page)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBe(0)
  await row(page, 'Node.js').click()
  const dialog = page.getByRole('dialog', { name: 'Node.js' })
  await expect(dialog).toContainText('Non riceve più aggiornamenti di sicurezza dal 30 aprile 2025.')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
