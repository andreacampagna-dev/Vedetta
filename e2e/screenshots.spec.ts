import { expect, test, type Page } from '@playwright/test'
import { checkDemo, detail, row } from './helpers'

// The pictures in the README: `npm run shots` saves them in docs/.
// They show the demo: invented PC, real KEV and NVD records copied on 22 December 2026.

test.skip(!process.env.SHOTS, 'Only with npm run shots')
test.use({ deviceScaleFactor: 2 })

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  // No message toast and no focus ring left by the settings dialog in the pictures
  await expect(page.locator('.notice')).not.toHaveClass(/visible/, { timeout: 10_000 })
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.screenshot({ path: `docs/${name}.png`, animations: 'disabled', caret: 'hide' })
}

async function theme(page: Page, value: 'Chiaro' | 'Scuro') {
  await page.getByRole('button', { name: 'Impostazioni' }).click()
  await page.getByRole('dialog', { name: 'Impostazioni' }).getByLabel(value).check()
  await page.keyboard.press('Escape')
}

test('desktop', async ({ page }) => {
  await checkDemo(page)
  await theme(page, 'Chiaro')
  await row(page, 'WinRAR').click()
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('WinRAR 7.11 (64-bit)')
  await shot(page, 'panoramica')

  await theme(page, 'Scuro')
  await row(page, 'Python').click()
  await expect(detail(page)).toContainText('La versione 3.8 non riceve più aggiornamenti')
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, 'scuro')
})

test('progress', async ({ page }) => {
  await page.goto('/?scenario=slow')
  await theme(page, 'Chiaro')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByText(/Vulnerabilità di .+ \(\d+ di \d+\)/)).toBeVisible()
  await page.waitForTimeout(2200)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.screenshot({ path: 'docs/controllo.png', animations: 'disabled', caret: 'hide' })
})

test('phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await checkDemo(page)
  await theme(page, 'Chiaro')
  await shot(page, 'telefono')
})
