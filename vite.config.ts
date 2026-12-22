import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// The window of the app. The same build opens in a browser: without
// Electron it runs on the recorded data of src/demo (see src/lib/bridge.ts).
export default defineConfig({
  base: './',
  plugins: [svelte()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Electron 45 is Chromium 140; the browser demo needs a recent browser anyway
    target: 'chrome120',
    assetsInlineLimit: 0,
    reportCompressedSize: false
  },
  server: { port: 5173, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
})
