import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { byMonth, hresultText, kbOf, KEEP_ANTIVIRUS, readPatches, summarizePatches, supportUrl } from '../src/lib/patches.ts'
import { DEMO_PATCHES } from '../src/demo/patches.ts'

const SECURITY = { id: '0FA1201D-4330-4FA8-8AE9-B877473B6441', name: 'Aggiornamenti della sicurezza', type: 'UpdateClassification' }
const PRODUCT = { id: '72e7624a-5b00-45d2-b92f-e561c0a6a160', name: 'Windows 11', type: 'Product' }
const DEFINITIONS = { id: 'e0789628-ce08-4437-be74-2495b842f43b', name: 'Definition Updates', type: 'UpdateClassification' }

describe('reading the Windows Update history', () => {
  it('classifies by the WSUS classification and keeps the localized name', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      total: 3,
      entries: [
        { title: '2026-12 Security Update (KB5135566) (26200.10248)', date: '2026-12-09T18:00:00.0000000Z', operation: 1, result: 2, hresult: 0, categories: [PRODUCT, SECURITY] },
        { title: 'NVIDIA - Display - 32.0.15.8157', date: '2026-09-30T08:31:00Z', operation: 1, result: 2, hresult: 0, categories: [] },
        { title: 'Windows Malicious Software Removal Tool x64 (KB890830)', date: '2026-12-09T17:00:00Z', operation: 1, result: 2, hresult: 0 }
      ]
    })
    expect(history.entries.map(entry => [entry.kb, entry.kind, entry.category])).toEqual([
      ['KB5135566', 'sicurezza', 'Aggiornamenti della sicurezza'],
      ['KB890830', 'antivirus', null],
      [null, 'altro', null]
    ])
  })

  it('turns result codes and HRESULTs into words and Windows error codes', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      entries: [
        { title: 'Update A (KB5132061)', date: '2026-11-12T18:40:00Z', operation: 1, result: 4, hresult: -2146498157, categories: [SECURITY] },
        { title: 'Update B (KB5000001)', date: '2026-11-10T18:40:00Z', operation: 2, result: 2, hresult: 0, categories: [] },
        { title: 'Update C', date: '2026-11-09T18:40:00Z', operation: 1, result: 9, hresult: 5 }
      ]
    })
    expect(history.entries.map(entry => [entry.outcome, entry.removal, entry.code])).toEqual([
      ['non-riuscito', false, '0x800F0993'],
      ['installato', true, null],
      ['non-avviato', false, null]
    ])
    expect(hresultText(-2147024891)).toBe('0x80070005')
    expect(hresultText(0)).toBeNull()
  })

  it('keeps only the newest antivirus definitions', () => {
    const entries = Array.from({ length: 50 }, (_, day) => ({
      title: 'Security Intelligence Update for Microsoft Defender Antivirus - KB2267602',
      date: new Date(Date.UTC(2026, 10, 1 + day)).toISOString(),
      operation: 1,
      result: 2,
      categories: [DEFINITIONS]
    }))
    const history = readPatches({ status: 'ok', source: 'wua', total: 50, entries })
    expect(history.entries).toHaveLength(KEEP_ANTIVIRUS)
    expect(history.total).toBe(50)
    expect(history.entries[0].date).toBe('2026-12-20T00:00:00.000Z')
  })

  it('drops odd values and dates that COM uses for "no date"', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      entries: [{ title: '' }, 'text', { title: 'Strange\u0007Title', date: '1899-12-30T00:00:00Z', operation: 1, result: 2 }, { title: 'x'.repeat(500), date: 'yesterday' }]
    })
    expect(history.entries.map(entry => [entry.title.length, entry.date])).toEqual([
      [13, null],
      [300, null]
    ])
  })

  it('reads the Get-HotFix fallback and says why it was used', () => {
    const history = readPatches({
      status: 'ok',
      source: 'hotfix',
      total: 2,
      message: 'Il servizio Windows Update è disattivato.',
      entries: [
        { title: 'KB5127648', date: '2026-10-14', description: 'Security Update' },
        { title: 'KB5127647', date: null, description: 'Update' }
      ]
    })
    expect(history.source).toBe('hotfix')
    expect(history.note).toBe('Il servizio Windows Update è disattivato.')
    expect(history.entries.map(entry => [entry.kb, entry.kind, entry.outcome])).toEqual([
      ['KB5127648', 'sicurezza', 'installato'],
      ['KB5127647', 'altro', 'installato']
    ])
  })

  it('fails clearly when Windows Update and Get-HotFix both failed', () => {
    expect(() => readPatches({ status: 'error', message: 'Accesso negato.' })).toThrow('Non riesco a leggere la cronologia degli aggiornamenti di Windows.')
    expect(() => readPatches('nothing')).toThrow('Windows Update non ha restituito dati.')
  })

  it('finds KB numbers and Microsoft support pages', () => {
    expect(kbOf('2026-11 Security Update (KB5132061) (26200.9974)')).toBe('KB5132061')
    expect(kbOf('Intel - System - 10.1.1.44')).toBeNull()
    expect(supportUrl('KB5132061')).toBe('https://support.microsoft.com/help/5132061')
  })
})

describe('the summary of the Windows section', () => {
  const history = readPatches(DEMO_PATCHES)
  const summary = summarizePatches(history)

  it('names the last security update and the failed one', () => {
    expect(summary.lastSecurity?.kb).toBe('KB5127648')
    expect(summary.lastAntivirus?.kb).toBe('KB2267602')
    expect(summary.failing).toEqual([expect.objectContaining({ kb: 'KB5132061', attempts: 2 })])
    expect(summary.failing[0].last.code).toBe('0x800F0993')
    expect(summary.counts).toEqual({ sicurezza: 5, antivirus: 15, driver: 1, altro: 0 })
  })

  it('forgets a failure once the same update installs', () => {
    const fixed = readPatches({
      ...DEMO_PATCHES,
      entries: [
        ...DEMO_PATCHES.entries,
        { title: '2026-11 Security Update (KB5132061) (26200.9974)', date: '2026-11-13T08:00:00Z', operation: 1, result: 2, hresult: 0, categories: [SECURITY] }
      ]
    })
    expect(summarizePatches(fixed).failing).toEqual([])
    expect(summarizePatches(fixed).lastSecurity?.kb).toBe('KB5132061')
  })

  it('groups the list by month, newest first', () => {
    const months = byMonth(history.entries)
    expect(months.map(month => month.label)).toEqual(['dicembre 2026', 'novembre 2026', 'ottobre 2026', 'settembre 2026', 'agosto 2026'])
    expect(months[1].entries.map(entry => entry.outcome)).toEqual(['non-riuscito', 'non-riuscito', 'installato', 'installato'])
  })
})

describe('the PowerShell scripts', () => {
  // Windows PowerShell 5.1 reads a file without BOM in the local code page:
  // the scripts stay ASCII so that no accented letter turns into garbage
  it('are plain ASCII', () => {
    const folder = join(import.meta.dirname, '..', 'collector')
    for (const name of readdirSync(folder).filter(file => file.endsWith('.ps1'))) {
      const text = readFileSync(join(folder, name), 'utf8')
      expect([...text].filter(char => char.charCodeAt(0) > 127), name).toEqual([])
    }
  })
})
