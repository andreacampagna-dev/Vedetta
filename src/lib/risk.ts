// From the inventory and the downloaded data to one assessment per program.
//
// Levels, from the most urgent:
// - critico: the installed version has a vulnerability in the CISA KEV catalog
//   (attackers are already using it);
// - alto: no more security updates (end of support), or a vulnerability with
//   EPSS from 10% or CVSS from 9.0;
// - medio: a vulnerability with CVSS from 7.0 or EPSS from 1%;
// - basso: only milder vulnerabilities, or just an update available;
// - ok (In regola): in the catalog, data downloaded, nothing found;
// - na (Non valutabile): not in the catalog, or the data could not be read.

import { findEntry, programVersion, targetKey, windowsInfo, type CatalogEntry } from './catalog.ts'
import { evaluate, type EditionRule, type EvalTarget } from './cpe.ts'
import { findRelease, releaseIsOver } from './feeds.ts'
import { longDate, percent, plural, score } from './format.ts'
import type {
  Assessment,
  CveHit,
  CveRecord,
  EolProduct,
  EolStatus,
  EpssScore,
  Gap,
  KevCatalog,
  KevEntry,
  Level,
  NvdResult,
  NvdTarget,
  OsInfo,
  Program,
  UpdatesResult,
  WingetPackage
} from './types.ts'
import { newestVersion } from './version.ts'

export type NvdState = NvdResult | 'error' | 'pending'
export type EolState = EolProduct | 'error' | 'pending'

export interface CheckInputs {
  programs: Program[]
  os: OsInfo | null
  updates: UpdatesResult | null
  kev: KevCatalog | null
  nvd: Map<string, NvdState>
  epss: Map<string, EpssScore> | null
  eol: Map<string, EolState>
  today: string
}

export const EPSS_HIGH = 0.1
export const EPSS_MEDIUM = 0.01
export const CVSS_CRITICAL = 9
export const CVSS_HIGH = 7
// Records without versions are mentioned only when recent: older ones are mostly
// about versions long gone
const UNVERSIONED_DAYS = 730

export interface Plan {
  targets: NvdTarget[]
  eolProducts: string[]
}

// What has to be downloaded for this inventory: Windows first, then the programs
export function planCheck(programs: Program[], os: OsInfo | null): Plan {
  const targets = new Map<string, NvdTarget>()
  const eol = new Set<string>()
  if (os) {
    const win = windowsInfo(os)
    if (win.target) targets.set(targetKey(win.target), win.target)
    if (win.eolProduct) eol.add(win.eolProduct)
  }
  for (const program of programs) {
    const entry = findEntry(program.name)
    if (!entry) continue
    for (const target of entry.targets) targets.set(targetKey(target), target)
    if (entry.eol) eol.add(entry.eol.product)
  }
  return { targets: [...targets.values()], eolProducts: [...eol] }
}

// ---- WinGet ----

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\b(x64|x86|64[- ]?bit|32[- ]?bit|amd64|arm64)\b[^)]*\)/g, ' ')
    .replace(/\b(x64|x86|amd64|arm64|64[- ]?bit|32[- ]?bit)\b/g, ' ')
    .replace(/\b[a-z]{2}-[a-z]{2}\b/g, ' ')
    .replace(/\d+(\.\d+)+/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim()
}

export function wingetIndex(updates: UpdatesResult | null) {
  const exact = new Map<string, WingetPackage[]>()
  const loose = new Map<string, WingetPackage[]>()
  if (updates?.status === 'ok') {
    for (const pkg of updates.packages) {
      const add = (map: Map<string, WingetPackage[]>, key: string) => map.set(key, [...(map.get(key) ?? []), pkg])
      add(exact, pkg.name)
      add(loose, normalizeName(pkg.name))
    }
  }
  return (program: Program): WingetPackage | null => {
    const found = exact.get(program.name) ?? loose.get(normalizeName(program.name)) ?? []
    if (found.length <= 1) return found[0] ?? null
    return found.find(pkg => pkg.installedVersion === program.version) ?? found[0]
  }
}

// ---- Vulnerabilities ----

function kevFor(id: string, record: CveRecord, kev: Map<string, KevEntry>): CveHit['kev'] {
  const entry = kev.get(id)
  if (entry) {
    return { added: entry.added, due: entry.due, action: entry.action || null, name: entry.name || null, ransomware: entry.ransomware || null }
  }
  if (record.nvdKev) {
    return { added: record.nvdKev.added, due: record.nvdKev.due, action: record.nvdKev.action, name: record.nvdKev.name, ransomware: null }
  }
  return null
}

function mergeRecords(states: NvdState[]): CveRecord[] {
  const byId = new Map<string, CveRecord>()
  for (const state of states) {
    if (typeof state !== 'object') continue
    for (const record of state.cves) {
      const known = byId.get(record.id)
      byId.set(record.id, known ? { ...known, configurations: [...known.configurations, ...record.configurations] } : record)
    }
  }
  return [...byId.values()]
}

function recentlyPublished(published: string, today: string): boolean {
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(published)) / 86_400_000
  return Number.isFinite(days) && days <= UNVERSIONED_DAYS
}

interface Findings {
  hits: CveHit[]
  unversioned: number
  fixedIn: string | null
}

function findHits(records: CveRecord[], target: EvalTarget, inputs: CheckInputs, kev: Map<string, KevEntry>): Findings {
  const hits: CveHit[] = []
  let unversioned = 0
  for (const record of records) {
    const result = evaluate(record.configurations, target)
    if (!result.affected) {
      if (result.unversioned && recentlyPublished(record.published, inputs.today)) unversioned++
      continue
    }
    hits.push({
      id: record.id,
      published: record.published,
      status: record.status,
      description: record.description,
      cvss: record.cvss,
      epss: inputs.epss?.get(record.id) ?? null,
      kev: kevFor(record.id, record, kev),
      fixedIn: result.fixedIn,
      fixedAfter: result.fixedAfter
    })
  }
  hits.sort(compareHits)
  let fixedIn: string | null = null
  for (const hit of hits) fixedIn = newestVersion([fixedIn, hit.fixedIn].filter((v): v is string => v !== null))
  return { hits, unversioned, fixedIn }
}

function compareHits(a: CveHit, b: CveHit): number {
  return (
    Number(b.kev !== null) - Number(a.kev !== null) ||
    (b.epss?.epss ?? -1) - (a.epss?.epss ?? -1) ||
    (b.cvss?.score ?? -1) - (a.cvss?.score ?? -1) ||
    b.published.localeCompare(a.published)
  )
}

// ---- End of support ----

function eolStatus(state: EolState | undefined, product: string, wanted: string[], today: string, gaps: Gap[]): EolStatus | null {
  if (state === 'error') {
    gaps.push('eol-error')
    return null
  }
  if (!state || state === 'pending') return null
  const release = findRelease(state, wanted)
  if (!release) {
    gaps.push('eol-unknown')
    return null
  }
  return {
    product,
    release: release.label ?? release.name,
    isEol: releaseIsOver(release, today),
    eolFrom: release.eolFrom,
    eoesFrom: release.eoesFrom,
    latest: release.latest
  }
}

// ---- Level and reason ----

// "una vulnerabilità nota", "3 vulnerabilità note"
const count = (n: number, one: string, many: string) => (n === 1 ? `una ${one}` : `${n} ${plural(n, one, many)}`)

function maxCvss(hits: CveHit[]): number {
  return Math.max(-1, ...hits.map(hit => hit.cvss?.score ?? -1))
}

function maxEpss(hits: CveHit[]): CveHit | null {
  return hits.reduce<CveHit | null>((best, hit) => ((hit.epss?.epss ?? -1) > (best?.epss?.epss ?? -1) ? hit : best), null)
}

interface Decision {
  level: Level
  reason: string
}

function decide(kind: 'os' | 'program', hits: CveHit[], eol: EolStatus | null, update: Assessment['update']): Decision | null {
  const kevHits = hits.filter(hit => hit.kev)
  const n = hits.length

  if (kevHits.length > 0) {
    const first = kevHits[0].id
    if (kind === 'os') {
      return {
        level: 'critico',
        reason:
          kevHits.length === 1
            ? `Mancano aggiornamenti: una vulnerabilità di Windows è già sfruttata dagli attaccanti (${first}).`
            : `Mancano aggiornamenti: ${kevHits.length} vulnerabilità di Windows sono già sfruttate dagli attaccanti.`
      }
    }
    return {
      level: 'critico',
      reason:
        kevHits.length === 1
          ? `Ha una vulnerabilità già sfruttata dagli attaccanti (${first}).`
          : `Ha ${kevHits.length} vulnerabilità già sfruttate dagli attaccanti.`
    }
  }

  if (eol?.isEol) {
    const since = eol.eolFrom ? ` dal ${longDate(eol.eolFrom)}` : ''
    let reason =
      kind === 'os' && eol.eoesFrom
        ? `Non riceve più aggiornamenti gratuiti${since}: solo i PC iscritti agli aggiornamenti estesi (ESU) li ricevono, fino al ${longDate(eol.eoesFrom)}.`
        : `Non riceve più aggiornamenti di sicurezza${since}.`
    if (n > 0) reason += ` Ha anche ${count(n, 'vulnerabilità nota', 'vulnerabilità note')}.`
    return { level: 'alto', reason }
  }

  const likely = maxEpss(hits)
  const worst = maxCvss(hits)
  if (likely?.epss && likely.epss.epss >= EPSS_HIGH) {
    return {
      level: 'alto',
      reason: `Ha una vulnerabilità con il ${percent(likely.epss.epss)} di probabilità di essere sfruttata nei prossimi 30 giorni (EPSS).`
    }
  }
  if (worst >= CVSS_CRITICAL) {
    return {
      level: 'alto',
      reason:
        n === 1
          ? `Ha una vulnerabilità critica (CVSS ${score(worst)}).`
          : `Ha ${count(n, 'vulnerabilità nota', 'vulnerabilità note')}, la più grave critica (CVSS ${score(worst)}).`
    }
  }
  if (worst >= CVSS_HIGH) {
    return {
      level: 'medio',
      reason:
        n === 1
          ? `Ha una vulnerabilità grave (CVSS ${score(worst)}).`
          : `Ha ${count(n, 'vulnerabilità nota', 'vulnerabilità note')}, la più grave con CVSS ${score(worst)}.`
    }
  }
  if (likely?.epss && likely.epss.epss >= EPSS_MEDIUM) {
    return {
      level: 'medio',
      reason: `Ha una vulnerabilità con il ${percent(likely.epss.epss)} di probabilità di essere sfruttata nei prossimi 30 giorni (EPSS).`
    }
  }
  if (n > 0) {
    let reason = `Ha ${count(n, 'vulnerabilità nota', 'vulnerabilità note')} senza punteggio CVSS.`
    if (worst >= 0) {
      reason =
        n === 1
          ? `Ha una vulnerabilità nota non grave (CVSS ${score(worst)}).`
          : `Ha ${n} vulnerabilità note non gravi (CVSS fino a ${score(worst)}).`
    }
    return { level: 'basso', reason }
  }
  if (update && update.via === 'winget') {
    return {
      level: 'basso',
      reason: update.version ? `È disponibile la versione ${update.version}.` : 'È disponibile un aggiornamento.'
    }
  }
  return null
}

// ---- One item ----

interface Base {
  key: string
  kind: 'os' | 'program'
  name: string
  publisher: string | null
  version: string | null
  registryName: string | null
}

function blank(base: Base): Assessment {
  return {
    ...base,
    comparedVersion: null,
    catalog: null,
    level: 'na',
    reason: '',
    pending: false,
    update: null,
    kevHits: [],
    otherHits: [],
    fixedIn: null,
    eol: null,
    unversioned: 0,
    gaps: []
  }
}

export function programKey(program: Program): string {
  return `p:${program.name.trim().toLowerCase()}|${(program.version ?? '').trim()}`
}

function catalogInfo(entry: CatalogEntry): Assessment['catalog'] {
  return { key: entry.key, label: entry.label, targets: entry.targets.map(targetKey), verifiedWith: entry.verifiedWith }
}

function programHw(program: Program, os: OsInfo | null): EvalTarget['hw'] {
  if (program.view === 'wow64') return 'x86'
  if (program.view === 'native' && (os?.architecture ?? '').toUpperCase() === 'AMD64') return 'x64'
  return null
}

function assessProgram(program: Program, inputs: CheckInputs, kev: Map<string, KevEntry>, lookup: ReturnType<typeof wingetIndex>): Assessment {
  const item = blank({
    key: programKey(program),
    kind: 'program',
    name: program.name,
    publisher: program.publisher,
    version: program.version,
    registryName: program.name
  })
  const entry = findEntry(program.name)
  const pkg = lookup(program)
  if (pkg?.isUpdateAvailable) {
    item.update = {
      version: newestVersion(pkg.availableVersions),
      wingetId: pkg.source === 'winget' ? pkg.id : null,
      via: 'winget'
    }
  }

  // Outside the catalog the risk is unknown, even with an update waiting:
  // the update is shown, the level stays "Non valutabile"
  if (!entry) {
    item.gaps.push('not-in-catalog')
    if (item.update) {
      item.reason = `${offer(item.update)} Non è nel catalogo, quindi non conosco le sue vulnerabilità.`
    } else {
      item.reason = pkg
        ? 'Non è nel catalogo, quindi non cerco le sue vulnerabilità. WinGet non segnala aggiornamenti.'
        : 'Non è nel catalogo, quindi non cerco le sue vulnerabilità.'
    }
    return item
  }

  item.catalog = catalogInfo(entry)
  const version = programVersion(entry, program)
  item.comparedVersion = version?.text ?? null

  // End of support
  if (entry.eol && version) {
    const state = inputs.eol.get(entry.eol.product)
    if (state === 'pending') item.pending = true
    item.eol = eolStatus(state, entry.eol.product, entry.eol.releases(program.name, version.parsed), inputs.today, item.gaps)
  }

  // Vulnerabilities
  let hits: CveHit[] = []
  if (entry.targets.length === 0) {
    item.gaps.push('cves-not-comparable')
  } else if (!version) {
    item.gaps.push('no-version')
  } else {
    const states = entry.targets.map(target => inputs.nvd.get(targetKey(target)) ?? 'pending')
    if (states.some(state => state === 'pending')) {
      item.pending = true
      item.gaps.push('nvd-pending')
    } else if (states.every(state => state === 'error')) {
      item.gaps.push('nvd-error')
    } else {
      if (states.some(state => state === 'error')) item.gaps.push('nvd-error')
      const edition: EditionRule | null = entry.edition?.(program.name, version.parsed) ?? null
      const target: EvalTarget = {
        products: entry.targets,
        version: version.parsed,
        edition,
        hw: programHw(program, inputs.os)
      }
      const found = findHits(mergeRecords(states), target, inputs, kev)
      hits = found.hits
      item.unversioned = found.unversioned
      item.fixedIn = found.fixedIn
    }
  }
  finish(item, hits, inputs)
  return item
}

function assessWindows(os: OsInfo, inputs: CheckInputs, kev: Map<string, KevEntry>): Assessment {
  const win = windowsInfo(os)
  const item = blank({
    key: 'os',
    kind: 'os',
    name: win.name,
    publisher: 'Microsoft',
    version: win.build ? `build ${win.build}` : null,
    registryName: os.productName
  })
  item.comparedVersion = win.version
  if (win.target) {
    item.catalog = {
      key: 'windows',
      label: 'Windows',
      targets: [targetKey(win.target)],
      verifiedWith: ['CVE-2026-145705']
    }
  }

  if (win.eolProduct) {
    const state = inputs.eol.get(win.eolProduct)
    if (state === 'pending') item.pending = true
    item.eol = eolStatus(state, win.eolProduct, win.eolReleases, inputs.today, item.gaps)
  } else {
    item.gaps.push('eol-unknown')
  }

  let hits: CveHit[] = []
  if (!win.target || !win.parsed) {
    item.gaps.push(win.target ? 'no-version' : 'not-in-catalog')
  } else {
    const state = inputs.nvd.get(targetKey(win.target)) ?? 'pending'
    if (state === 'pending') {
      item.pending = true
      item.gaps.push('nvd-pending')
    } else if (state === 'error') {
      item.gaps.push('nvd-error')
    } else {
      const target: EvalTarget = { products: [win.target], version: win.parsed, edition: null, hw: win.hw }
      const found = findHits(state.cves, target, inputs, kev)
      hits = found.hits
      item.unversioned = found.unversioned
      item.fixedIn = found.fixedIn
    }
  }
  if (hits.length > 0) item.update = { version: item.fixedIn, wingetId: null, via: 'windows-update' }
  finish(item, hits, inputs)
  return item
}

// What WinGet offers, in one sentence
function offer(update: Assessment['update']): string {
  if (!update || update.via !== 'winget') return ''
  return update.version ? `È disponibile la versione ${update.version}.` : 'È disponibile un aggiornamento.'
}

const UNCHECKED: Gap[] = ['nvd-error', 'nvd-pending', 'no-version', 'cves-not-comparable', 'not-in-catalog']

function finish(item: Assessment, hits: CveHit[], inputs: CheckInputs) {
  item.kevHits = hits.filter(hit => hit.kev)
  item.otherHits = hits.filter(hit => !hit.kev)
  if (hits.length > 0 && inputs.epss === null) item.gaps.push('epss-missing')

  // Only when the vulnerabilities were really checked does "nothing found" mean
  // something: an update alone is then a low risk, and no update is In regola
  const checked = item.catalog !== null && !item.gaps.some(gap => UNCHECKED.includes(gap))
  const decision = decide(item.kind, hits, item.eol, checked ? item.update : null)
  if (decision) {
    item.level = decision.level
    item.reason = decision.reason
    return
  }

  item.level = 'na'
  const extra = offer(item.update) ? ` ${offer(item.update)}` : ''
  if (item.pending) {
    item.reason = 'Controllo in corso.'
  } else if (checked) {
    item.level = 'ok'
    item.reason = item.kind === 'os' ? 'Nessuna vulnerabilità nota per questa build.' : 'Nessuna vulnerabilità nota per questa versione.'
  } else if (item.gaps.includes('cves-not-comparable')) {
    item.reason = item.eol?.eolFrom
      ? `Supportato fino al ${longDate(item.eol.eolFrom)}. Le sue vulnerabilità non si possono confrontare con la versione installata.${extra}`
      : `Le sue vulnerabilità non si possono confrontare con la versione installata.${extra}`
  } else if (item.gaps.includes('nvd-error')) {
    item.reason = `Non sono riuscito a scaricare le sue vulnerabilità dall'NVD.${extra}`
  } else if (item.gaps.includes('no-version')) {
    item.reason = `Non riporta la versione installata, quindi non posso confrontarla.${extra}`
  } else {
    item.reason = 'Non riconosco questa versione di Windows, quindi non cerco le sue vulnerabilità.'
  }
}

// ---- Everything ----

export function assessAll(inputs: CheckInputs): Assessment[] {
  const kev = new Map((inputs.kev?.entries ?? []).map(entry => [entry.cve, entry]))
  const lookup = wingetIndex(inputs.updates)
  const items: Assessment[] = []
  if (inputs.os) items.push(assessWindows(inputs.os, inputs, kev))

  const seen = new Set<string>()
  for (const program of inputs.programs) {
    const item = assessProgram(program, inputs, kev, lookup)
    if (seen.has(item.key)) continue
    seen.add(item.key)
    items.push(item)
  }
  return items
}

// The CVEs whose EPSS is worth asking for: only those that affect the PC
export function affectingCves(items: Assessment[]): string[] {
  return [...new Set(items.flatMap(item => [...item.kevHits, ...item.otherHits].map(hit => hit.id)))]
}

export const LEVEL_RANK: Record<Level, number> = { critico: 0, alto: 1, medio: 2, basso: 3, ok: 4, na: 5 }

// For the order inside a group and for the beacon on the horizon
export function urgency(item: Assessment): number[] {
  return [
    LEVEL_RANK[item.level],
    -item.kevHits.length,
    -Math.max(-1, ...[...item.kevHits, ...item.otherHits].map(hit => hit.epss?.epss ?? -1)),
    -maxCvss([...item.kevHits, ...item.otherHits])
  ]
}

export function compareUrgency(a: Assessment, b: Assessment): number {
  const ua = urgency(a)
  const ub = urgency(b)
  for (let i = 0; i < ua.length; i++) if (ua[i] !== ub[i]) return ua[i] - ub[i]
  return 0
}

