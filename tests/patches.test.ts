import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { byMonth, hresultText, kbOf, KEEP_ANTIVIRUS, readPatches, summarizePatches, supportUrl } from '../src/lib/patches.ts'
import { DEMO_PATCHES } from '../src/demo/patches.ts'

const SECURITY = { id: '0FA1201D-4330-4FA8-8AE9-B877473B6441', name: 'Aggiornamenti della sicurezza', type: 'UpdateClassification' }
const PRODUCT = { id: '72e7624a-5b00-45d2-b92f-e561c0a6a160', name: 'Windows 11', type: 'Product' }
const DEFINITIONS = { id: 'e0789628-ce08-4437-be74-2495b842f43b', name: 'Definition Updates', type: 'UpdateClassification' }

// As an Italian Windows writes it (from a real PC): the number comes before "KB"
const ITALIAN_DEFENDER = (version: string) =>
  `Aggiornamento dell'intelligence sulla sicurezza per Microsoft Defender Antivirus -2267602 KB (versione ${version}) - Canale corrente (Generico)`

// An installed update whose classification has a name and no id
const named = (day: number, name: string, type = 'UpdateClassification') => ({
  title: `Aggiornamento (KB50000${day})`,
  date: `2026-12-${day}T18:00:00Z`,
  operation: 1,
  result: 2,
  categories: [{ id: '', name, type }]
})

// A cumulative update that Windows Update could not install (0x800F0993)
const failedAt = (date: string) => ({
  title: '2026-11 Aggiornamento cumulativo (KB5132061) (26200.9974)',
  date,
  operation: 1,
  result: 4,
  hresult: -2146498157,
  categories: []
})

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

  it('reads the KB number also after the number, as the Italian titles write it', () => {
    expect(kbOf(ITALIAN_DEFENDER('1.465.88.0'))).toBe('KB2267602')
    expect(kbOf('Aggiornamento (KB 5135566)')).toBe('KB5135566')
  })

  it('forgets a failed antivirus definition once a newer one installs', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      entries: [
        { title: ITALIAN_DEFENDER('1.465.95.0'), date: '2026-12-22T08:00:00Z', operation: 1, result: 2, hresult: 0, categories: [] },
        { title: ITALIAN_DEFENDER('1.465.88.0'), date: '2026-12-21T08:00:00Z', operation: 1, result: 4, hresult: -2147024894, categories: [] }
      ]
    })
    expect(history.entries.map(entry => entry.kind)).toEqual(['antivirus', 'antivirus'])
    expect(summarizePatches(history).failing).toEqual([])
    expect(summarizePatches(history).lastAntivirus?.date).toBe('2026-12-22T08:00:00Z')
  })

  it('recognizes the classification with braces, or by its name when the id is missing', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      entries: [
        { title: 'A (KB5000020)', date: '2026-12-20T18:00:00Z', operation: 1, result: 2, categories: [{ id: '{0FA1201D-4330-4FA8-8AE9-B877473B6441}', name: 'x', type: 'UpdateClassification' }] },
        named(19, 'Security Updates'),
        named(18, 'Aggiornamenti della sicurezza'),
        named(17, 'Aggiornamenti delle definizioni'),
        named(16, 'Driver'),
        named(15, 'Aggiornamenti critici'),
        named(14, 'Security Updates', 'Product')
      ]
    })
    expect(history.entries.map(entry => entry.kind)).toEqual(['sicurezza', 'sicurezza', 'sicurezza', 'antivirus', 'driver', 'altro', 'altro'])
  })

  it('uses Get-HotFix to tell the security updates and to add those installed without Windows Update', () => {
    const history = readPatches({
      status: 'ok',
      source: 'wua',
      entries: [{ title: 'Aggiornamento cumulativo (KB5135566) (26300.10248)', date: '2026-12-09T18:00:00Z', operation: 1, result: 2, hresult: 0, categories: [] }],
      hotfixes: [
        { title: 'KB5135566', date: '2026-12-09', description: 'Security Update' },
        { title: 'KB5143579', date: '2026-12-11', description: 'Security Update' },
        { title: 'KB5127647', date: '2026-10-14', description: 'Update' }
      ]
    })
    // KB5135566 stays one row, the one from Windows Update with its time
    expect(history.entries.map(entry => [entry.kb, entry.kind, entry.date])).toEqual([
      ['KB5143579', 'sicurezza', '2026-12-11'],
      ['KB5135566', 'sicurezza', '2026-12-09T18:00:00Z'],
      ['KB5127647', 'altro', '2026-10-14']
    ])
    expect(history.entries.every(entry => entry.installedNow)).toBe(true)
    expect(summarizePatches(history).lastSecurity?.kb).toBe('KB5143579')
  })

  it('does not report as failed an update that Windows Update could not install and that was installed by hand', () => {
    const raw ={ status: 'ok', source: 'wua', entries: [failedAt('2026-11-13T09:00:00Z'), failedAt('2026-11-12T19:00:00Z')] }
    expect(summarizePatches(readPatches(raw)).failing.map(item => [item.kb, item.attempts])).toEqual([['KB5132061', 2]])
    // Installed from the Microsoft Update Catalog the same day: Get-HotFix knows only the day
    const history = readPatches({ ...raw, hotfixes: [{ title: 'KB5132061', date: '2026-11-13', description: 'Security Update' }] })
    expect(summarizePatches(history).failing).toEqual([])
    expect(summarizePatches(history).lastSecurity?.kb).toBe('KB5132061')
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
