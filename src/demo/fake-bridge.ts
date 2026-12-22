// The bridge of the browser demo. Instead of PowerShell and the network it
// answers with the invented PC of inventory.ts and the real data recorded in
// snapshot.json (copied on 22 December 2026). EPSS is not recorded: in the
// demo it is reported as not downloaded.
//
// ?scenario=error simulates a PC where PowerShell is blocked,
// ?scenario=offline one where NVD does not answer for two products.

import { BridgeError } from '../lib/bridge.ts'
import { targetKey } from '../lib/catalog.ts'
import type {
  AcceptedRisk,
  CveRecord,
  EolProduct,
  KevCatalog,
  NvdTarget,
  Progress,
  Report,
  Settings,
  Theme,
  VedettaBridge
} from '../lib/types.ts'
import { DemoPc } from './demo-pc.ts'
import snapshot from './snapshot.json'

const data = snapshot as unknown as {
  copiedOn: string
  kev: KevCatalog
  nvd: Record<string, CveRecord[]>
  eol: Record<string, EolProduct>
}

export const SNAPSHOT_DATE = data.copiedOn

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// Short pauses so the progress can be seen; almost none in automated tests,
// unless ?scenario=slow asks for the real pace (for the screenshots)
const pace = (scenario: string | null) => (navigator.webdriver && scenario !== 'slow' ? 0.05 : 1)

// GitHub ignores the case of owner and repository names, so the check does too
const ALLOWED_LINKS = /^https:\/\/(nvd\.nist\.gov|www\.cisa\.gov|endoflife\.date|www\.first\.org|learn\.microsoft\.com|github\.com\/andreacampagna-dev\/Vedetta)(\/|$)/i

export function createFakeBridge(scenario: string | null): VedettaBridge {
  const speed = pace(scenario)
  const pc = new DemoPc()
  const listeners = new Set<(progress: Progress) => void>()
  let settings: Settings = { theme: 'system', accepted: [], hasNvdKey: false, canStoreSecrets: true }
  let report: Report | null = null
  const offline = new Set(scenario === 'offline' ? ['a:videolan:vlc_media_player', 'a:keepass:keepass'] : [])

  const emit = (progress: Progress) => listeners.forEach(listener => listener(progress))

  return {
    async platform() {
      return { mode: 'demo', runtime: 'browser', appVersion: __APP_VERSION__ }
    },
    async inventory() {
      await pause(700 * speed)
      if (scenario === 'error') {
        throw new BridgeError(
          'Un criterio di Windows impedisce di eseguire gli script PowerShell di Vedetta.',
          'inventory, uscita 1: File inventory.ps1 cannot be loaded because running scripts is disabled on this system. (scenario di prova)'
        )
      }
      return pc.inventory()
    },
    async updates() {
      await pause(1600 * speed)
      return pc.updates()
    },
    async installWingetModule() {
      return { ok: false, message: 'Nella prova nel browser non si installa niente.' }
    },
    async upgrade(id: string) {
      await pause(2200 * speed)
      return pc.upgrade(id)
    },
    async kev() {
      await pause(400 * speed)
      return data.kev
    },
    async nvd(target: NvdTarget) {
      const key = targetKey(target)
      emit({ kind: 'nvd-page', target: key, page: 1, pages: 1 })
      await pause(280 * speed)
      if (offline.has(key)) throw new BridgeError("L'NVD non ha risposto.", `${key}: HTTP 503 (scenario di prova)`)
      return { target: key, cves: data.nvd[key] ?? [], syncedAt: `${data.copiedOn}T09:00:00.000Z`, fromCache: true }
    },
    async epss() {
      await pause(300 * speed)
      throw new BridgeError("Nella prova nel browser l'EPSS non viene scaricato.", null)
    },
    async eol(product: string) {
      await pause(200 * speed)
      const found = data.eol[product]
      if (!found) throw new BridgeError('Le date di fine supporto non sono disponibili.', product)
      return found
    },
    async getSettings() {
      return settings
    },
    async setSettings(patch: { theme?: Theme; accepted?: AcceptedRisk[] }) {
      settings = { ...settings, ...patch }
      return settings
    },
    async setNvdKey(key: string | null) {
      if (key !== null && !/^[A-Za-z0-9-]{16,64}$/.test(key.trim())) {
        throw new BridgeError('La chiave non ha il formato di una chiave API NVD.')
      }
      // The demo keeps nothing: it only shows how the setting behaves
      settings = { ...settings, hasNvdKey: key !== null }
      return settings
    },
    async loadReport() {
      return report
    },
    async saveReport(value: Report) {
      report = value
    },
    async clearCache() {
      await pause(200 * speed)
    },
    async openExternal(url: string) {
      if (!ALLOWED_LINKS.test(url)) return false
      window.open(url, '_blank', 'noopener,noreferrer')
      return true
    },
    onProgress(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    }
  }
}
