import { expect, type Page } from '@playwright/test'

// Opens the demo and runs a check until the verdict is on screen
export async function checkDemo(page: Page, scenario = '') {
  await page.goto(scenario ? `/?scenario=${scenario}` : '/')
  await page.getByRole('button', { name: 'Controlla il PC' }).click()
  await expect(page.getByRole('button', { name: 'Controlla di nuovo' })).toBeEnabled({ timeout: 20_000 })
}

export const row = (page: Page, name: string) => page.locator('button.row', { hasText: name })

export const detail = (page: Page) => page.getByRole('complementary', { name: 'Dettagli del programma scelto' })
