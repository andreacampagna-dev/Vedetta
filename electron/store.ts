// Settings, last report and history, saved as JSON in the user folder
// (%APPDATA%\Vedetta). The NVD API key is encrypted with safeStorage
// (DPAPI on Windows, tied to the Windows account) and never reaches the window.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, safeStorage } from 'electron'
import { readHistory, type History } from '../src/lib/history.ts'
import type { AcceptedRisk, Report, Settings, Theme } from '../src/lib/types.ts'

interface Stored {
  theme: Theme
  accepted: AcceptedRisk[]
  nvdKey: string | null
  autoCheck: boolean
}

const THEMES = new Set<Theme>(['system', 'light', 'dark'])
const DAY = /^\d{4}-\d{2}-\d{2}$/
const NVD_KEY = /^[A-Za-z0-9-]{16,64}$/
const MAX_REPORT = 8 * 1024 * 1024
const MAX_HISTORY = 4 * 1024 * 1024

const settingsPath = () => join(app.getPath('userData'), 'settings.json')
const reportPath = () => join(app.getPath('userData'), 'report.json')
const historyPath = () => join(app.getPath('userData'), 'history.json')

async function writeAtomic(path: string, text: string) {
  await mkdir(join(path, '..'), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  await writeFile(temp, text)
  await rename(temp, path)
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '')

function checkAccepted(value: unknown): AcceptedRisk[] {
  if (!Array.isArray(value)) return []
  const list: AcceptedRisk[] = []
  for (const item of value.slice(0, 500)) {
    if (typeof item !== 'object' || item === null) continue
    const risk = item as Record<string, unknown>
    const key = text(risk.key, 400)
    const until = text(risk.until, 10)
    if (!key || !DAY.test(until)) continue
    list.push({
      key,
      name: text(risk.name, 300),
      version: typeof risk.version === 'string' ? risk.version.slice(0, 100) : null,
      until,
      note: text(risk.note, 300),
      at: text(risk.at, 40)
    })
  }
  return list
}

let current: Stored | null = null

async function load(): Promise<Stored> {
  if (current) return current
  let raw: Record<string, unknown> = {}
  try {
    raw = JSON.parse(await readFile(settingsPath(), 'utf8')) as Record<string, unknown>
  } catch {
    // First start, or an unreadable file: the defaults are used
  }
  current = {
    theme: THEMES.has(raw.theme as Theme) ? (raw.theme as Theme) : 'system',
    accepted: checkAccepted(raw.accepted),
    nvdKey: typeof raw.nvdKey === 'string' ? raw.nvdKey : null,
    autoCheck: raw.autoCheck === true
  }
  return current
}

async function save(stored: Stored) {
  current = stored
  await writeAtomic(settingsPath(), JSON.stringify(stored, null, 2))
}

function view(stored: Stored): Settings {
  return {
    theme: stored.theme,
    accepted: stored.accepted,
    hasNvdKey: stored.nvdKey !== null,
    canStoreSecrets: safeStorage.isEncryptionAvailable(),
    autoCheck: stored.autoCheck
  }
}

export async function getSettings(): Promise<Settings> {
  return view(await load())
}

export async function setSettings(patch: unknown): Promise<Settings> {
  const stored = { ...(await load()) }
  const change = (typeof patch === 'object' && patch !== null ? patch : {}) as Record<string, unknown>
  if (THEMES.has(change.theme as Theme)) stored.theme = change.theme as Theme
  if ('accepted' in change) stored.accepted = checkAccepted(change.accepted)
  if (typeof change.autoCheck === 'boolean') stored.autoCheck = change.autoCheck
  await save(stored)
  return view(stored)
}

export async function setNvdKey(key: unknown): Promise<Settings> {
  const stored = { ...(await load()) }
  if (key === null) {
    stored.nvdKey = null
  } else {
    if (typeof key !== 'string' || !NVD_KEY.test(key.trim())) throw new Error('La chiave non ha il formato di una chiave API NVD.')
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Questo sistema non offre la cifratura: la chiave non può essere salvata.')
    stored.nvdKey = safeStorage.encryptString(key.trim()).toString('base64')
  }
  await save(stored)
  return view(stored)
}

export async function nvdKey(): Promise<string | null> {
  const stored = await load()
  if (!stored.nvdKey) return null
  try {
    return safeStorage.decryptString(Buffer.from(stored.nvdKey, 'base64'))
  } catch {
    return null
  }
}

export async function loadReport(): Promise<Report | null> {
  try {
    const report = JSON.parse(await readFile(reportPath(), 'utf8')) as Report
    return report && report.schema === 1 && Array.isArray(report.items) ? report : null
  } catch {
    return null
  }
}

export async function saveReport(report: unknown) {
  const value = report as Report
  if (typeof report !== 'object' || report === null || value.schema !== 1 || !Array.isArray(value.items)) {
    throw new Error('Rapporto non valido.')
  }
  const json = JSON.stringify(report)
  if (json.length > MAX_REPORT) throw new Error('Rapporto troppo grande.')
  await writeAtomic(reportPath(), json)
}

// The history is checked when read and when written: only the expected
// fields, with their limits, ever reach the disk or the window
export async function loadHistory(): Promise<History> {
  try {
    return readHistory(JSON.parse(await readFile(historyPath(), 'utf8')))
  } catch {
    return readHistory(null)
  }
}

export async function saveHistory(history: unknown) {
  const json = JSON.stringify(readHistory(history))
  if (json.length > MAX_HISTORY) throw new Error('Storico troppo grande.')
  await writeAtomic(historyPath(), json)
}
