import { defineConfig, devices } from '@playwright/test'

// The tests open the built page (vite preview). Without Electron the page
// uses the demo bridge (src/demo/fake-bridge.ts): invented PC, recorded data,
// no network and no PowerShell.
// `npm run shots` names the screenshot spec: only then it runs (and saves docs/*.png)
if (process.argv.some(arg => arg.includes('screenshots'))) process.env.SHOTS = '1'

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4174',
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 860 },
    browserName: 'chromium',
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    // If a test fails on GitHub, the report keeps what happened
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      // Lets a machine with a different Chromium build run the tests
      executablePath: process.env.PW_EXECUTABLE_PATH || undefined
    }
  },
  webServer: {
    command: 'npm run build:web && npm run preview',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
})
