import { expect, type Page } from '@playwright/test'

// Opens the demo and runs a check until the verdict is on screen
export async function checkDemo(page: Page, scenario = '') {
  await page.goto(scenario ? `/?scenario=${scenario}` : '/')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toBeEnabled({ timeout: 20_000 })
}

// Moves to a section with the link of the sidebar
export async function open(page: Page, section: 'Panoramica' | 'Programmi' | 'Windows' | 'Storico' | 'Impostazioni' | 'Come funziona') {
  await page.getByRole('navigation', { name: 'Sezioni' }).getByRole('link', { name: section, exact: false }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(section)
}

export const verdictTitle = (page: Page) => page.locator('#verdict-title')

export const row = (page: Page, name: string) => page.locator('button.row', { hasText: name })

export const detail = (page: Page) => page.getByRole('complementary', { name: 'Dettagli del programma scelto' })

export async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBe(0)
}
