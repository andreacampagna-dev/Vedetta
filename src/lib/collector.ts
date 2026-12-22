// Checks what the PowerShell scripts print before anything else uses it.
// The scripts are ours, but the values come from the registry and from
// WinGet: names can be very long or odd, so every field is checked and cut.

import type { Inventory, OsInfo, Program, UpdatesResult, UpgradeResult, WingetPackage } from './types.ts'

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

// Removes control characters and trims
function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  // eslint-disable-next-line no-control-regex
  const text = String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  return text ? text.slice(0, max) : null
}

// The id rule of WinGet package identifiers, also enforced by upgrade.ps1
export const WINGET_ID = /^[A-Za-z0-9][A-Za-z0-9.+_-]{0,127}$/

const MARKER = 'VEDETTA_JSON:'

// The scripts print one line "VEDETTA_JSON:{...}". Anything else on the
// output (warnings of other modules) is ignored.
export function extractJson(stdout: string): unknown {
  const line = stdout
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .find(row => row.startsWith(MARKER))
  if (!line) throw new Error('Lo script non ha restituito dati.')
  return JSON.parse(line.slice(MARKER.length))
}

function readOs(raw: unknown): OsInfo {
  const os = isObject(raw) ? raw : {}
  const ubr = typeof os.ubr === 'number' && Number.isSafeInteger(os.ubr) && os.ubr >= 0 ? os.ubr : null
  return {
    productName: clean(os.productName, 120),
    displayVersion: clean(os.displayVersion, 20),
    releaseId: clean(os.releaseId, 20),
    currentBuild: clean(os.currentBuild, 20),
    ubr,
    editionId: clean(os.editionId, 60),
    installationType: clean(os.installationType, 40),
    architecture: clean(os.architecture, 20)
  }
}

const VIEWS = new Set(['native', 'wow64', 'user'])

function readProgram(raw: unknown): Program | null {
  if (!isObject(raw)) return null
  const name = clean(raw.name, 300)
  if (!name) return null
  return {
    name,
    version: clean(raw.version, 100),
    publisher: clean(raw.publisher, 200),
    installDate: clean(raw.installDate, 16),
    view: VIEWS.has(String(raw.view)) ? (raw.view as Program['view']) : 'native',
    key: clean(raw.key, 200) ?? name
  }
}

export function readInventory(raw: unknown): Inventory {
  if (!isObject(raw) || raw.schema !== 1 || !Array.isArray(raw.programs)) throw new Error("L'inventario non ha il formato atteso.")
  const programs = raw.programs
    .slice(0, 5000)
    .map(readProgram)
    .filter((p): p is Program => p !== null)
  return {
    schema: 1,
    collectedAt: clean(raw.collectedAt, 40) ?? new Date().toISOString(),
    os: readOs(raw.os),
    programs
  }
}

function readPackage(raw: unknown): WingetPackage | null {
  if (!isObject(raw)) return null
  const id = clean(raw.id, 128)
  const name = clean(raw.name, 300)
  if (!id || !name || !WINGET_ID.test(id)) return null
  const versions = Array.isArray(raw.availableVersions) ? raw.availableVersions : []
  return {
    name,
    id,
    installedVersion: clean(raw.installedVersion, 100),
    availableVersions: versions
      .slice(0, 100)
      .map(v => clean(v, 100))
      .filter((v): v is string => v !== null),
    isUpdateAvailable: raw.isUpdateAvailable === true,
    source: clean(raw.source, 60)
  }
}

export function readUpdates(raw: unknown): UpdatesResult {
  if (!isObject(raw)) throw new Error('WinGet non ha restituito dati.')
  if (raw.status === 'ok' && Array.isArray(raw.packages)) {
    return {
      status: 'ok',
      packages: raw.packages
        .slice(0, 3000)
        .map(readPackage)
        .filter((p): p is WingetPackage => p !== null)
    }
  }
  const status = raw.status === 'module-missing' || raw.status === 'winget-error' ? raw.status : 'winget-error'
  return { status, message: clean(raw.message, 500) }
}

export function readUpgrade(raw: unknown): UpgradeResult {
  if (!isObject(raw)) throw new Error('WinGet non ha restituito un esito.')
  return {
    ok: raw.ok === true,
    status: clean(raw.status, 80) ?? 'Sconosciuto',
    rebootRequired: raw.rebootRequired === true,
    message: clean(raw.message, 500)
  }
}
