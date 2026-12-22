import { describe, expect, it } from 'vitest'
import { fileName, reportCsv } from '../src/lib/export.ts'
import { assessAll } from '../src/lib/risk.ts'
import type { Report } from '../src/lib/types.ts'
import { DEMO_INVENTORY } from '../src/demo/inventory.ts'
import { demoInputs } from './helpers.ts'

function report(programs = DEMO_INVENTORY.programs): Report {
  return {
    schema: 1,
    checkedAt: '2026-12-22T09:00:00.000Z',
    mode: 'demo',
    runtime: 'browser',
    items: assessAll(demoInputs({ programs })),
    wingetStatus: 'ok',
    kev: null,
    epssDate: null,
    problems: [],
    patches: null
  }
}

describe('the CSV of the programs', () => {
  it('opens in Excel: BOM, semicolons, Windows line ends, one row per item', () => {
    const csv = reportCsv(report(), [], '2026-12-22')
    const lines = csv.slice(1).trimEnd().split('\r\n')
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(lines[0].split(';')).toHaveLength(12)
    expect(lines).toHaveLength(25)
    expect(lines.find(line => line.startsWith('WinRAR'))).toMatch(/^WinRAR 7\.11 \(64-bit\);win\.rar GmbH;7\.11\.0;7\.11\.0;Critico;.*;7\.13\.0;sì;CVE-2025-8088 CVE-2025-6218;/)
  })

  it('marks the accepted risks with their date', () => {
    const items = report().items
    const winrar = items.find(item => item.name.startsWith('WinRAR'))
    const csv = reportCsv(report(), [{ key: winrar?.key ?? '', name: 'WinRAR', version: '7.11.0', until: '2027-01-21', note: '', at: '' }], '2026-12-22')
    expect(csv.split('\r\n').find(line => line.startsWith('WinRAR'))).toMatch(/;2027-01-21$/)
  })

  it('keeps names from the registry from running as formulas or breaking the columns', () => {
    const evil = [
      { name: '=HYPERLINK("http://example.com","Clicca")', version: '1.0', publisher: '@evil', installDate: null, view: 'native' as const, key: 'evil' },
      { name: 'Nome; con "virgolette"', version: '-2', publisher: null, installDate: null, view: 'native' as const, key: 'odd' }
    ]
    const csv = reportCsv(report(evil), [], '2026-12-22')
    expect(csv).toContain(`"'=HYPERLINK(""http://example.com"",""Clicca"")";'@evil;1.0;`)
    expect(csv).toContain(`"Nome; con ""virgolette""";;'-2;`)
  })

  it('names the files with the day and nothing a file system could refuse', () => {
    expect(fileName('rapporto', '2026-12-22', 'pdf')).toBe('Vedetta rapporto 2026-12-22.pdf')
    expect(fileName('programmi', '2026-12-22', 'csv')).toBe('Vedetta programmi 2026-12-22.csv')
  })
})
