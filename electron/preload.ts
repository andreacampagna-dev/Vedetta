// Runs before the page, isolated from it. The page gets only these
// functions, each tied to one request of the Electron side; it has no other
// access to the computer. Answers come back as { ok, value } or
// { ok: false, message, details } and src/lib/bridge.ts unwraps them.
//
// Sandboxed preload: it can import only electron, so nothing else is imported here.

import { contextBridge, ipcRenderer } from 'electron'

const call =
  (channel: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(`vedetta:${channel}`, ...args)

contextBridge.exposeInMainWorld('vedettaNative', {
  platform: call('platform'),
  inventory: call('inventory'),
  updates: call('updates'),
  patches: call('patches'),
  installWingetModule: call('install-module'),
  upgrade: call('upgrade'),
  kev: call('kev'),
  nvd: call('nvd'),
  epss: call('epss'),
  eol: call('eol'),
  getSettings: call('get-settings'),
  setSettings: call('set-settings'),
  setNvdKey: call('set-nvd-key'),
  loadReport: call('load-report'),
  saveReport: call('save-report'),
  loadHistory: call('load-history'),
  saveHistory: call('save-history'),
  clearCache: call('clear-cache'),
  savePdf: call('save-pdf'),
  saveCsv: call('save-csv'),
  openExternal: call('open-external'),
  onProgress: (callback: (progress: unknown) => void) => {
    const listener = (_event: unknown, progress: unknown) => callback(progress)
    ipcRenderer.on('vedetta:progress', listener)
    return () => {
      ipcRenderer.removeListener('vedetta:progress', listener)
    }
  }
})
