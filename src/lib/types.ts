// Shapes shared by the window (renderer) and the Electron side (main).
// Everything that crosses the bridge is plain JSON.

import type { History } from './history.ts'

export type Level = 'critico' | 'alto' | 'medio' | 'basso' | 'ok' | 'na'

// From the most urgent to the least: the order of the groups in the list
export const LEVELS: readonly Level[] = ['critico', 'alto', 'medio', 'basso', 'ok', 'na']

// ---- What the PowerShell collector reports ----

export interface Program {
  name: string
  version: string | null
  publisher: string | null
  installDate: string | null
  // Which part of the registry it came from: 64-bit view, 32-bit view (WOW6432Node) or the user's own
  view: 'native' | 'wow64' | 'user'
  key: string
}

export interface OsInfo {
  productName: string | null
  displayVersion: string | null
  releaseId: string | null
  currentBuild: string | null
  ubr: number | null
  editionId: string | null
  installationType: string | null
  // PROCESSOR_ARCHITECTURE of the system: AMD64, ARM64 or x86
  architecture: string | null
}

export interface Inventory {
  schema: 1
  collectedAt: string
  os: OsInfo
  programs: Program[]
}

export interface WingetPackage {
  name: string
  id: string
  installedVersion: string | null
  availableVersions: string[]
  isUpdateAvailable: boolean
  source: string | null
}

export type UpdatesResult =
  | { status: 'ok'; packages: WingetPackage[] }
  | { status: 'module-missing' | 'winget-error' | 'unavailable'; message: string | null }

export interface UpgradeResult {
  ok: boolean
  status: string
  rebootRequired: boolean
  message: string | null
}

// ---- Windows Update history ----

// antivirus: Defender definitions and the malicious software removal tool
export type PatchKind = 'sicurezza' | 'antivirus' | 'driver' | 'altro'
export const PATCH_KINDS: readonly PatchKind[] = ['sicurezza', 'antivirus', 'driver', 'altro']

// OperationResultCode of Windows Update: 0 not started ... 5 aborted
export type PatchOutcome = 'installato' | 'con-errori' | 'non-riuscito' | 'interrotto' | 'in-corso' | 'non-avviato'

export interface PatchEntry {
  title: string
  kb: string | null
  // ISO date and time in UTC, or only the day when it comes from Get-HotFix
  date: string | null
  kind: PatchKind
  // The classification as Windows names it, in the language of Windows
  category: string | null
  removal: boolean
  outcome: PatchOutcome
  // HRESULT of a failed operation, as Windows shows it: 0x800F0993
  code: string | null
  // Get-HotFix lists it among the updates installed now
  installedNow?: boolean
}

export interface PatchHistory {
  // wua: Windows Update; hotfix: Get-HotFix, when Windows Update did not answer
  source: 'wua' | 'hotfix'
  collectedAt: string
  // How many entries Windows keeps, before Vedetta keeps only the newest antivirus ones
  total: number
  entries: PatchEntry[]
  // Why Get-HotFix was used
  note: string | null
}

// ---- NVD, reduced to what the evaluation needs ----

export interface CpeMatch {
  vulnerable: boolean
  criteria: string
  versionStartIncluding?: string
  versionStartExcluding?: string
  versionEndIncluding?: string
  versionEndExcluding?: string
}

export interface ConfigNode {
  operator: string
  negate?: boolean
  cpeMatch: CpeMatch[]
}

export interface Configuration {
  operator?: string
  negate?: boolean
  nodes: ConfigNode[]
}

export interface Cvss {
  score: number
  severity: string
  version: string
  vector: string
  // NVD's own analysis (Primary) or the score of whoever published the CVE (Secondary)
  type: string
  source: string
}

export interface CveRecord {
  id: string
  published: string
  lastModified: string
  status: string
  description: string
  cvss: Cvss | null
  // The CISA fields NVD copies into its records
  nvdKev: { added: string; due: string | null; action: string | null; name: string | null } | null
  configurations: Configuration[]
}

export interface NvdTarget {
  part: 'a' | 'o'
  vendor: string
  product: string
}

export interface NvdResult {
  target: string
  cves: CveRecord[]
  syncedAt: string
  fromCache: boolean
}

// ---- CISA Known Exploited Vulnerabilities ----

export interface KevEntry {
  cve: string
  vendor: string
  product: string
  name: string
  added: string
  due: string | null
  action: string
  ransomware: string
  notes: string
}

export interface KevCatalog {
  catalogVersion: string
  dateReleased: string
  count: number
  entries: KevEntry[]
}

// ---- FIRST EPSS ----

export interface EpssScore {
  cve: string
  epss: number
  percentile: number
  date: string
}

// ---- endoflife.date ----

export interface EolRelease {
  name: string
  label: string | null
  releaseDate: string | null
  isEol: boolean
  eolFrom: string | null
  // End of the paid extended support (Windows 10 ESU), when the product has one
  eoesFrom: string | null
  latest: string | null
}

export interface EolProduct {
  product: string
  releases: EolRelease[]
}

// ---- Settings and saved report ----

export type Theme = 'system' | 'light' | 'dark'

export interface AcceptedRisk {
  key: string
  name: string
  version: string | null
  until: string
  note: string
  at: string
}

export interface Settings {
  theme: Theme
  accepted: AcceptedRisk[]
  hasNvdKey: boolean
  // False when the system offers no encryption for the NVD key (Linux without a keyring)
  canStoreSecrets: boolean
  // Check by itself at start when the last check is more than a day old
  autoCheck: boolean
}

export interface Platform {
  // demo: the inventory is invented (not Windows, or VEDETTA_DEMO=1)
  mode: 'windows' | 'demo'
  // browser: the page runs without Electron, on recorded data
  runtime: 'electron' | 'browser'
  appVersion: string
}

export type Progress =
  | { kind: 'nvd-page'; target: string; page: number; pages: number }
  | { kind: 'nvd-wait'; target: string; seconds: number }

// ---- Result of a check ----

export interface CveHit {
  id: string
  published: string
  status: string
  description: string
  cvss: Cvss | null
  epss: EpssScore | null
  kev: {
    added: string
    due: string | null
    action: string | null
    name: string | null
    ransomware: string | null
  } | null
  fixedIn: string | null
  fixedAfter: string | null
}

export interface EolStatus {
  product: string
  release: string
  isEol: boolean
  eolFrom: string | null
  eoesFrom: string | null
  latest: string | null
}

export type Gap =
  | 'not-in-catalog'
  | 'nvd-error'
  | 'nvd-pending'
  | 'no-version'
  | 'eol-error'
  | 'eol-unknown'
  | 'epss-missing'
  | 'cves-not-comparable'

export interface Assessment {
  key: string
  kind: 'os' | 'program'
  name: string
  publisher: string | null
  version: string | null
  comparedVersion: string | null
  registryName: string | null
  catalog: { key: string; label: string; targets: string[]; verifiedWith: string[] } | null
  level: Level
  reason: string
  pending: boolean
  update: { version: string | null; wingetId: string | null; via: 'winget' | 'windows-update' } | null
  kevHits: CveHit[]
  otherHits: CveHit[]
  fixedIn: string | null
  eol: EolStatus | null
  unversioned: number
  gaps: Gap[]
}

export interface Report {
  schema: 1
  checkedAt: string
  mode: Platform['mode']
  runtime: Platform['runtime']
  items: Assessment[]
  wingetStatus: UpdatesResult['status'] | 'not-run'
  kev: { catalogVersion: string; dateReleased: string } | null
  epssDate: string | null
  problems: string[]
  // Missing in the reports of Vedetta 1.0
  patches?: PatchHistory | null
}

export interface SaveResult {
  saved: boolean
  path: string | null
}

export interface VedettaBridge {
  platform(): Promise<Platform>
  inventory(): Promise<Inventory>
  updates(): Promise<UpdatesResult>
  patches(): Promise<PatchHistory>
  installWingetModule(): Promise<{ ok: boolean; message: string | null }>
  upgrade(id: string): Promise<UpgradeResult>
  kev(): Promise<KevCatalog>
  nvd(target: NvdTarget): Promise<NvdResult>
  epss(cves: string[]): Promise<EpssScore[]>
  eol(product: string): Promise<EolProduct>
  getSettings(): Promise<Settings>
  setSettings(patch: { theme?: Theme; accepted?: AcceptedRisk[]; autoCheck?: boolean }): Promise<Settings>
  setNvdKey(key: string | null): Promise<Settings>
  loadReport(): Promise<Report | null>
  saveReport(report: Report): Promise<void>
  loadHistory(): Promise<History>
  saveHistory(history: History): Promise<void>
  clearCache(): Promise<void>
  // Electron asks where to save; in the browser demo the page prints or downloads itself
  savePdf(name: string): Promise<SaveResult>
  saveCsv(name: string, content: string): Promise<SaveResult>
  openExternal(url: string): Promise<boolean>
  onProgress(callback: (progress: Progress) => void): () => void
}
