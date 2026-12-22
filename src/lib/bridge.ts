// The window talks to the computer only through this bridge.
// In the Windows app it is the preload of Electron (window.vedettaNative);
// in a browser, where that does not exist, the recorded demo stands in.

import type { VedettaBridge } from './types.ts'

type Envelope = { ok: true; value: unknown } | { ok: false; message: string; details: string | null }
type NativeCall = (...args: unknown[]) => Promise<Envelope>

interface NativeApi extends Record<Exclude<keyof VedettaBridge, 'onProgress'>, NativeCall> {
  onProgress: VedettaBridge['onProgress']
}

declare global {
  interface Window {
    vedettaNative?: NativeApi
  }
}

export class BridgeError extends Error {
  readonly details: string | null
  constructor(message: string, details: string | null = null) {
    super(message)
    this.details = details
  }
}

function wrap(native: NativeApi): VedettaBridge {
  const call =
    <T>(name: Exclude<keyof VedettaBridge, 'onProgress'>) =>
    async (...args: unknown[]): Promise<T> => {
      const answer = await native[name](...args)
      if (!answer.ok) throw new BridgeError(answer.message, answer.details)
      return answer.value as T
    }
  return {
    platform: call('platform'),
    inventory: call('inventory'),
    updates: call('updates'),
    patches: call('patches'),
    installWingetModule: call('installWingetModule'),
    upgrade: call('upgrade'),
    kev: call('kev'),
    nvd: call('nvd'),
    epss: call('epss'),
    eol: call('eol'),
    getSettings: call('getSettings'),
    setSettings: call('setSettings'),
    setNvdKey: call('setNvdKey'),
    loadReport: call('loadReport'),
    saveReport: call('saveReport'),
    loadHistory: call('loadHistory'),
    saveHistory: call('saveHistory'),
    clearCache: call('clearCache'),
    savePdf: call('savePdf'),
    saveCsv: call('saveCsv'),
    openExternal: call('openExternal'),
    onProgress: callback => native.onProgress(callback)
  }
}

export async function loadBridge(): Promise<VedettaBridge> {
  if (window.vedettaNative) return wrap(window.vedettaNative)
  const { createFakeBridge } = await import('../demo/fake-bridge.ts')
  return createFakeBridge(new URLSearchParams(location.search).get('scenario'))
}

export function errorText(error: unknown): { message: string; details: string | null } {
  if (error instanceof BridgeError) return { message: error.message, details: error.details }
  if (error instanceof Error) return { message: error.message, details: null }
  return { message: 'Errore imprevisto.', details: null }
}
