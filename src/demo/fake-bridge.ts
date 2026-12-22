// The bridge of the browser demo. Instead of PowerShell and the network it
// answers with the invented PC of inventory.ts and the real data recorded in
// snapshot.json (copied on 22 December 2026). EPSS is not recorded: in the
// demo it is reported as not downloaded.
//
// ?scenario=error simulates a PC where PowerShell is blocked,
// ?scenario=offline one where NVD does not answer for two products and
// Windows Update does not answer, ?scenario=nuovo a PC with no history yet.

import { BridgeError } from '../lib/bridge.ts'
import { targetKey } from '../lib/catalog.ts'
import { emptyHistory, type History } from '../lib/history.ts'
import { readPatches } from '../lib/patches.ts'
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
import { DEMO_HISTORY } from './history.ts'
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
const ALLOWED_LINKS =
  /^https:\/\/(nvd\.nist\.gov|www\.cisa\.gov|endoflife\.date|www\.first\.org|learn\.microsoft\.com|support\.microsoft\.com|github\.com\/andreacampagna-dev\/Vedetta)(\/|$)/i

export function createFakeBridge(scenario: string | null): VedettaBridge {
  const speed = pace(scenario)
  const pc = new DemoPc()
  const listeners = new Set<(progress: Progress) => void>()
  let settings: Settings = { theme: 'system', accepted: [], hasNvdKey: false, canStoreSecrets: true, autoCheck: false }
  let report: Report | null = null
  // ?scenario=nuovo: a PC never checked before, with an empty history
  let history: History = scenario === 'nuovo' ? emptyHistory() : structuredClone(DEMO_HISTORY)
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
    async patches() {
      await pause(900 * speed)
      if (scenario === 'offline') {
        throw new BridgeError('Non riesco a leggere la cronologia degli aggiornamenti di Windows.', 'patches: Windows Update non ha risposto (scenario di prova)')
      }
      return readPatches(pc.patches())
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
    async setSettings(patch: { theme?: Theme; accepted?: AcceptedRisk[]; autoCheck?: boolean }) {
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
    async loadHistory() {
      return history
    },
    async saveHistory(value: History) {
      history = value
    },
    async clearCache() {
      await pause(200 * speed)
    },
    // The browser's own print window, where "Salva come PDF" is one of the printers
    async savePdf() {
      window.print()
      return { saved: false, path: null }
    },
    async saveCsv(name: string, content: string) {
      const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
      const link = Object.assign(document.createElement('a'), { href: url, download: name })
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return { saved: true, path: null }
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
