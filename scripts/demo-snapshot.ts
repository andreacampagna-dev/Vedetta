// Builds src/demo/snapshot.json, the recorded data the browser demo uses
// instead of the network: for each product of the demo PC, the real NVD
// records of tests/fixtures/nvd, plus the KEV entries and end-of-support dates.
//
// Run from the project folder: node scripts/demo-snapshot.ts

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { targetKey } from '../src/lib/catalog.ts'
import { readEol, readKev } from '../src/lib/feeds.ts'
import { reduceCve } from '../src/lib/nvd.ts'
import { planCheck } from '../src/lib/risk.ts'
import { DEMO_INVENTORY } from '../src/demo/inventory.ts'
import type { CveRecord, EolProduct } from '../src/lib/types.ts'

const root = join(import.meta.dirname, '..')
const fixtures = join(root, 'tests', 'fixtures')

export function buildSnapshot() {
  const raw = readdirSync(join(fixtures, 'nvd'))
    .filter(name => name.endsWith('.json'))
    .toSorted()
    .map(name => JSON.parse(readFileSync(join(fixtures, 'nvd', name), 'utf8')) as unknown)

  const plan = planCheck(DEMO_INVENTORY.programs, DEMO_INVENTORY.os)
  const nvd: Record<string, CveRecord[]> = {}
  for (const target of plan.targets) {
    const key = targetKey(target)
    nvd[key] = raw
      .map(record => reduceCve(record, key))
      .filter((record): record is CveRecord => record !== null && record.configurations.length > 0)
  }

  const kev = readKev(JSON.parse(readFileSync(join(fixtures, 'kev-subset.json'), 'utf8')))
  const eol: Record<string, EolProduct> = {}
  for (const product of plan.eolProducts) {
    const parsed = readEol(JSON.parse(readFileSync(join(fixtures, 'eol', `${product}.json`), 'utf8')), product)
    if (parsed) eol[product] = parsed
  }

  return { copiedOn: '2026-12-22', kev, nvd, eol }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const snapshot = buildSnapshot()
  writeFileSync(join(root, 'src', 'demo', 'snapshot.json'), `${JSON.stringify(snapshot)}\n`)
  const counts = Object.entries(snapshot.nvd).map(([key, list]) => `${key} ${list.length}`)
  console.log(`snapshot.json: ${counts.join(', ')}`)
}
