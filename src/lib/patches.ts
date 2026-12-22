// The Windows Update history printed by collector/patches.ps1: checked,
// classified and summed up for the Windows section.

import type { PatchEntry, PatchHistory, PatchKind, PatchOutcome } from './types.ts'

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  return text ? text.slice(0, max) : null
}

// WSUS classification GUIDs, the categories Windows Update gives every update:
// Security Updates and Definition Updates from "WSUS Classification GUIDs",
// Drivers from the Get-WsusClassification reference (learn.microsoft.com).
// Every other classification (Updates, Critical Updates, Update Rollups...) is "altro".
const CLASSIFICATIONS: Record<string, PatchKind> = {
  '0fa1201d-4330-4fa8-8ae9-b877473b6441': 'sicurezza',
  'e0789628-ce08-4437-be74-2495b842f43b': 'antivirus',
  'ebfc1fc5-71a4-4f7b-9aca-3b9a503104a0': 'driver'
}

// When a history entry has the classification without its id, its name is
// the next best thing. Windows writes it in its own language: the English
// words are those of Get-WsusClassification ("Security Updates", "Definition
// Updates", "Drivers"), the Italian ones how an Italian Windows may say them
const CLASSIFICATION_NAMES: [RegExp, PatchKind][] = [
  [/security|sicurezza|protezione/i, 'sicurezza'],
  [/definition|definizion/i, 'antivirus'],
  [/driver/i, 'driver']
]

// Recognized by their number, whatever classification they carry:
// Microsoft Defender security intelligence and the Malicious Software Removal Tool
const KNOWN_KB: Record<string, PatchKind> = { KB2267602: 'antivirus', KB890830: 'antivirus' }

// OperationResultCode: 0 orcNotStarted ... 5 orcAborted
const OUTCOMES: PatchOutcome[] = ['non-avviato', 'in-corso', 'installato', 'con-errori', 'non-riuscito', 'interrotto']

// Only the newest ones: Defender gets new definitions several times a day
export const KEEP_ANTIVIRUS = 30
const MAX_ENTRIES = 3000

// "KB5132061", and also "2267602 KB" as the Italian Windows writes the
// Defender titles ("Microsoft Defender Antivirus -2267602 KB (versione ...)")
export function kbOf(title: string): string | null {
  const match = /\bKB\s?(\d{6,8})\b/i.exec(title) ?? /\b(\d{6,8})\s?KB\b/i.exec(title)
  return match ? `KB${match[1]}` : null
}

// -2146498157 -> "0x800F0993", as Windows shows its error codes
export function hresultText(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value === 0) return null
  return `0x${(value >>> 0).toString(16).toUpperCase().padStart(8, '0')}`
}

export function supportUrl(kb: string): string {
  return `https://support.microsoft.com/help/${kb.slice(2)}`
}

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function readDate(value: unknown): string | null {
  const text = clean(value, 40)
  if (!text || !(ISO_TIME.test(text) || ISO_DAY.test(text))) return null
  if (Number.isNaN(Date.parse(text.length === 10 ? `${text}T00:00:00Z` : text))) return null
  // 1899-12-30 and 1601-01-01 are how a missing date comes out of COM
  return Number(text.slice(0, 4)) < 2000 ? null : text
}

function readCategories(value: unknown): { kind: PatchKind | null; name: string | null } {
  const list = Array.isArray(value) ? value.filter(isObject).slice(0, 20) : []
  let kind: PatchKind | null = null
  let name: string | null = null
  for (const category of list) {
    // The id may come with braces, or empty
    const id = (clean(category.id, 60) ?? '').replace(/[{}\s]/g, '').toLowerCase()
    const label = clean(category.name, 80)
    if (!kind && CLASSIFICATIONS[id]) kind = CLASSIFICATIONS[id]
    if (category.type === 'UpdateClassification') {
      name ??= label
      if (!kind && label) kind = CLASSIFICATION_NAMES.find(([words]) => words.test(label))?.[1] ?? null
    }
  }
  return { kind, name }
}

function readWuaEntry(raw: Json): PatchEntry | null {
  const title = clean(raw.title, 300)
  if (!title) return null
  const kb = kbOf(title)
  const classification = readCategories(raw.categories)
  const outcome = typeof raw.result === 'number' ? (OUTCOMES[raw.result] ?? 'non-avviato') : 'non-avviato'
  const failed = outcome === 'non-riuscito' || outcome === 'interrotto' || outcome === 'con-errori'
  return {
    title,
    kb,
    date: readDate(raw.date),
    kind: (kb && KNOWN_KB[kb]) || classification.kind || 'altro',
    category: classification.name,
    // UpdateOperation: 1 installation, 2 uninstallation
    removal: raw.operation === 2,
    outcome,
    code: failed ? hresultText(raw.hresult) : null
  }
}

function readHotfixEntry(raw: Json): PatchEntry | null {
  const title = clean(raw.title, 300)
  if (!title) return null
  const kb = kbOf(title)
  const description = clean(raw.description, 80)
  return {
    title,
    kb,
    date: readDate(raw.date),
    // Win32_QuickFixEngineering writes "Security Update", "Update" or "Hotfix";
    // the Italian words cover a Windows that translates them
    kind: (kb && KNOWN_KB[kb]) || (/security|sicurezza|protezione/i.test(description ?? '') ? 'sicurezza' : 'altro'),
    category: description,
    removal: false,
    outcome: 'installato',
    code: null,
    installedNow: true
  }
}

// A date as milliseconds; a day without time counts as its start
export function entryTime(entry: PatchEntry): number {
  if (!entry.date) return Number.NEGATIVE_INFINITY
  return Date.parse(entry.date.length === 10 ? `${entry.date}T00:00:00` : entry.date)
}

// Entries without a date go last, in their order
export function newestFirst(a: PatchEntry, b: PatchEntry): number {
  const ta = entryTime(a)
  const tb = entryTime(b)
  return ta === tb ? 0 : tb > ta ? 1 : -1
}

export function readPatches(raw: unknown, now = new Date()): PatchHistory {
  if (!isObject(raw)) throw new Error('Windows Update non ha restituito dati.')
  if (raw.status !== 'ok' || !Array.isArray(raw.entries)) {
    const reason = clean(raw.message, 500)
    throw Object.assign(new Error('Non riesco a leggere la cronologia degli aggiornamenti di Windows.'), { details: reason })
  }
  const source = raw.source === 'hotfix' ? 'hotfix' : 'wua'
  const read = source === 'hotfix' ? readHotfixEntry : readWuaEntry
  let entries = raw.entries
    .slice(0, MAX_ENTRIES)
    .filter(isObject)
    .map(read)
    .filter((entry): entry is PatchEntry => entry !== null)

  // Get-HotFix, read alongside Windows Update, lists the updates installed
  // now. It fills three gaps: a cumulative update whose history entry has no
  // classification is a security update when Windows calls its package one;
  // an update that failed in Windows Update and was then installed by hand
  // (a downloaded .msu) is installed; one installed outside Windows Update,
  // with no entry in its history, is added
  if (source === 'wua' && Array.isArray(raw.hotfixes)) {
    const fixes = raw.hotfixes
      .slice(0, MAX_ENTRIES)
      .filter(isObject)
      .map(readHotfixEntry)
      .filter((entry): entry is PatchEntry => entry !== null && entry.kb !== null)
    const listed = new Set(fixes.map(fix => fix.kb))
    const security = new Set(fixes.filter(fix => fix.kind === 'sicurezza').map(fix => fix.kb))
    entries = entries.map(entry => {
      if (!entry.kb || !listed.has(entry.kb)) return entry
      const kind = entry.kind === 'altro' && security.has(entry.kb) ? 'sicurezza' : entry.kind
      return succeeded(entry) ? { ...entry, kind, installedNow: true } : { ...entry, kind }
    })
    const installed = new Set(entries.filter(succeeded).map(entry => entry.kb))
    entries = [...entries, ...fixes.filter(fix => !installed.has(fix.kb))]
  }
  entries = entries.toSorted(newestFirst)

  // Keeps every entry except the oldest antivirus ones
  let antivirus = 0
  const kept = entries.filter(entry => entry.kind !== 'antivirus' || ++antivirus <= KEEP_ANTIVIRUS)
  const total = typeof raw.total === 'number' && Number.isSafeInteger(raw.total) && raw.total >= 0 ? raw.total : entries.length
  return {
    source,
    collectedAt: now.toISOString(),
    total,
    entries: kept,
    note: source === 'hotfix' ? clean(raw.message, 300) : null
  }
}

// ---- What the Windows section says about it ----

export const succeeded = (entry: PatchEntry) => !entry.removal && (entry.outcome === 'installato' || entry.outcome === 'con-errori')
const failure = (entry: PatchEntry) => !entry.removal && (entry.outcome === 'non-riuscito' || entry.outcome === 'interrotto')

export interface Failing {
  key: string
  kb: string | null
  title: string
  attempts: number
  last: PatchEntry
}

export interface PatchSummary {
  lastSecurity: PatchEntry | null
  lastAntivirus: PatchEntry | null
  // Updates that did not install and have not installed since: only the
  // attempts of the last `days` days of the history, older ones are past
  failing: Failing[]
  counts: Record<PatchKind, number>
}

const keyOf = (entry: PatchEntry) => entry.kb ?? entry.title

export function summarizePatches(history: PatchHistory, days = 60): PatchSummary {
  const entries = history.entries.toSorted(newestFirst)
  // Counted back from the newest entry, not from today: a history read a
  // while ago says the same thing when it is shown again
  const newest = entries.length ? entryTime(entries[0]) : Number.NEGATIVE_INFINITY
  const since = newest - days * 86_400_000
  const counts: Record<PatchKind, number> = { sicurezza: 0, antivirus: 0, driver: 0, altro: 0 }
  for (const entry of entries) counts[entry.kind]++

  const failing = new Map<string, Failing>()
  for (const entry of entries) {
    if (!failure(entry) || entryTime(entry) < since) continue
    const key = keyOf(entry)
    // Installed afterwards, or installed now according to Get-HotFix
    // (which knows only the day, maybe the same day of the failure)
    const installedLater = entries.some(
      other => keyOf(other) === key && succeeded(other) && (other.installedNow === true || entryTime(other) >= entryTime(entry))
    )
    if (installedLater) continue
    const known = failing.get(key)
    if (known) known.attempts++
    else failing.set(key, { key, kb: entry.kb, title: entry.title, attempts: 1, last: entry })
  }

  return {
    lastSecurity: entries.find(entry => entry.kind === 'sicurezza' && succeeded(entry)) ?? null,
    lastAntivirus: entries.find(entry => entry.kind === 'antivirus' && succeeded(entry)) ?? null,
    failing: [...failing.values()],
    counts
  }
}

export interface PatchMonth {
  key: string
  label: string
  entries: PatchEntry[]
}

const MONTH = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })

// The list of the Windows section, a block per month from the newest
export function byMonth(entries: PatchEntry[]): PatchMonth[] {
  const months: PatchMonth[] = []
  for (const entry of entries.toSorted(newestFirst)) {
    const time = entryTime(entry)
    const date = Number.isFinite(time) ? new Date(time) : null
    const key = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : 'senza-data'
    const label = date ? MONTH.format(date) : 'Senza data'
    const last = months.at(-1)
    if (last?.key === key) last.entries.push(entry)
    else months.push({ key, label, entries: [entry] })
  }
  return months
}
