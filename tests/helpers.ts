import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readEol, readKev } from '../src/lib/feeds.ts'
import { reduceCve } from '../src/lib/nvd.ts'
import type { CheckInputs } from '../src/lib/risk.ts'
import type { CveRecord, EolProduct, KevCatalog, NvdResult } from '../src/lib/types.ts'
import { DEMO_INVENTORY, DEMO_UPDATES } from '../src/demo/inventory.ts'
import snapshot from '../src/demo/snapshot.json'

const fixtures = join(import.meta.dirname, 'fixtures')

export function rawRecord(id: string): unknown {
  return JSON.parse(readFileSync(join(fixtures, 'nvd', `${id}.json`), 'utf8'))
}

export function record(id: string, needle: string | null = null): CveRecord {
  const reduced = reduceCve(rawRecord(id), needle)
  if (!reduced) throw new Error(`Cannot read ${id}`)
  return reduced
}

export function kevSubset(): KevCatalog {
  const kev = readKev(JSON.parse(readFileSync(join(fixtures, 'kev-subset.json'), 'utf8')))
  if (!kev) throw new Error('Cannot read the KEV subset')
  return kev
}

export function eolFixture(product: string): EolProduct {
  const eol = readEol(JSON.parse(readFileSync(join(fixtures, 'eol', `${product}.json`), 'utf8')), product)
  if (!eol) throw new Error(`Cannot read ${product}`)
  return eol
}

// The demo PC with the recorded data, as the browser demo sees it
export function demoInputs(overrides: Partial<CheckInputs> = {}): CheckInputs {
  const data = snapshot as unknown as { nvd: Record<string, CveRecord[]>; kev: KevCatalog; eol: Record<string, EolProduct> }
  const nvd = new Map<string, NvdResult>(
    Object.entries(data.nvd).map(([target, cves]) => [target, { target, cves, syncedAt: '2026-12-22T09:00:00.000Z', fromCache: true }])
  )
  return {
    programs: DEMO_INVENTORY.programs,
    os: DEMO_INVENTORY.os,
    updates: DEMO_UPDATES,
    kev: data.kev,
    nvd,
    epss: null,
    eol: new Map(Object.entries(data.eol)),
    today: '2026-12-22',
    ...overrides
  }
}
