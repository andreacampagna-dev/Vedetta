import { expect, test, type Page } from '@playwright/test'
import { checkDemo, detail, open, row } from './helpers'

// The pictures in the README: `npm run shots` saves them in docs/.
// They show the demo: invented PC, real KEV and NVD records copied on 22 December 2026.

test.skip(!process.env.SHOTS, 'Only with npm run shots')
test.use({ deviceScaleFactor: 2 })

async function shot(page: Page, name: string, fullPage = false) {
  await page.evaluate(() => document.fonts.ready)
  // No message toast and no focus ring in the pictures
  await expect(page.locator('.notice')).not.toHaveClass(/visible/, { timeout: 10_000 })
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.screenshot({ path: `docs/${name}.png`, animations: 'disabled', caret: 'hide', fullPage })
}

async function theme(page: Page, value: 'Chiaro' | 'Scuro') {
  await open(page, 'Impostazioni')
  await page.getByLabel(value).check()
}

test('desktop', async ({ page }) => {
  await checkDemo(page)
  await theme(page, 'Chiaro')
  await open(page, 'Panoramica')
  await shot(page, 'panoramica')

  await open(page, 'Programmi')
  await row(page, 'WinRAR').click()
  await expect(detail(page).getByRole('heading', { level: 2 })).toHaveText('WinRAR 7.11 (64-bit)')
  await shot(page, 'programmi')

  await open(page, 'Windows')
  await shot(page, 'windows')

  await open(page, 'Storico')
  await page.getByRole('radio', { name: 'Tutto', exact: true }).check()
  await page.locator('.plot svg').hover({ position: { x: 380, y: 110 } })
  await shot(page, 'storico')

  await theme(page, 'Scuro')
  await open(page, 'Panoramica')
  await shot(page, 'scuro')
})

test('progress', async ({ page }) => {
  await page.goto('/?scenario=slow')
  await theme(page, 'Chiaro')
  await open(page, 'Panoramica')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByText(/Vulnerabilità di .+ \(\d+ di \d+\)/)).toBeVisible()
  await page.waitForTimeout(2200)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.screenshot({ path: 'docs/controllo.png', animations: 'disabled', caret: 'hide' })
})

test('phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await checkDemo(page)
  await page.getByRole('button', { name: 'Sezioni' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Impostazioni' }).click()
  await page.getByLabel('Chiaro').check()
  await page.getByRole('button', { name: 'Sezioni' }).click()
  await page.getByRole('dialog').getByRole('link', { name: /^Panoramica/ }).click()
  await shot(page, 'telefono')
})
