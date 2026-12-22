import { defineConfig } from 'vite'

// Builds the Electron side (main process and preload) into dist-electron as
// CommonJS, the format Electron loads. Electron and the Node modules stay
// outside the bundle; the shared code of src/lib goes inside.
export default defineConfig({
  // The files of public/ belong to the window, not to this side
  publicDir: false,
  build: {
    outDir: 'dist-electron',
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    reportCompressedSize: false,
    lib: {
      entry: { main: 'electron/main.ts', preload: 'electron/preload.ts' },
      formats: ['cjs'],
      fileName: (_format, name) => `${name}.cjs`
    },
    rollupOptions: {
      external: ['electron', /^node:/]
    }
  }
})
