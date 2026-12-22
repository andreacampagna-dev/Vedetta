import { describe, expect, it } from 'vitest'
import { findRelease, readEol, readEpss, readKev, releaseIsOver } from '../src/lib/feeds.ts'
import { nvdQuery, readPage, reduceCve } from '../src/lib/nvd.ts'
import { eolFixture, kevSubset, rawRecord } from './helpers.ts'

describe('KEV', () => {
  it('reads the CISA catalog', () => {
    const kev = kevSubset()
    expect(kev.catalogVersion).toBe('2026.12.18')
    const entry = kev.entries.find(e => e.cve === 'CVE-2025-8088')
    expect(entry).toMatchObject({ vendor: 'RARLAB', product: 'WinRAR', added: '2025-08-12', ransomware: 'Known' })
  })

  it('refuses anything else', () => {
    expect(readKev({})).toBeNull()
    expect(readKev({ vulnerabilities: [{ cveID: 'not a cve' }] })).toBeNull()
  })
})

describe('EPSS', () => {
  it('turns the text numbers into numbers and drops bad rows', () => {
    const scores = readEpss({
      status: 'OK',
      data: [
        { cve: 'CVE-2025-0411', epss: '0.012340000', percentile: '0.780000000', date: '2026-12-21' },
        { cve: 'CVE-2025-8088', epss: 'high', percentile: '0.9', date: '2026-12-21' },
        { cve: 'nope', epss: '0.5', percentile: '0.5', date: '2026-12-21' }
      ]
    })
    expect(scores).toEqual([{ cve: 'CVE-2025-0411', epss: 0.01234, percentile: 0.78, date: '2026-12-21' }])
  })
})

describe('endoflife.date', () => {
  it('finds releases by name or label, with or without punctuation', () => {
    const windows = eolFixture('windows')
    expect(findRelease(windows, ['11 25H2 (W)'])?.eolFrom).toBe('2027-10-12')
    expect(findRelease(windows, ['11-25h2-w'])?.eolFrom).toBe('2027-10-12')
    expect(findRelease(windows, ['10 22H2 (W)', '10 22H2'])?.eoesFrom).toBe('2028-10-10')
  })

  it('does not mix 3.1 and 3.10, and accepts a prefix only when it is unique', () => {
    const python = readEol({ result: { releases: [{ name: '3.10' }, { name: '3.11' }] } }, 'python')
    if (!python) throw new Error('unreadable')
    expect(findRelease(python, ['3.1'])).toBeNull()
    const server = readEol({ result: { releases: [{ name: '2025-ltsc', label: '2025 (LTSC)' }, { name: '2022' }] } }, 'windows-server')
    if (!server) throw new Error('unreadable')
    expect(findRelease(server, ['2025'])?.name).toBe('2025-ltsc')
  })

  it('checks the end date against today', () => {
    const office = eolFixture('office')
    const release = findRelease(office, ['2021'])
    if (!release) throw new Error('missing')
    expect(releaseIsOver(release, '2026-10-12')).toBe(false)
    expect(releaseIsOver(release, '2026-10-13')).toBe(true)
  })
})

describe('NVD records', () => {
  it('keeps only the configurations of the product being synced', () => {
    const all = reduceCve(rawRecord('CVE-2024-31497'), null)
    const putty = reduceCve(rawRecord('CVE-2024-31497'), 'a:putty:putty')
    expect(all?.configurations.length).toBeGreaterThan(1)
    expect(putty?.configurations).toHaveLength(1)
    expect(putty?.cvss).toMatchObject({ score: 5.9, severity: 'MEDIUM', version: '3.1' })
  })

  it('copies the KEV fields NVD adds', () => {
    expect(reduceCve(rawRecord('CVE-2025-0411'), null)?.nvdKev?.added).toBe('2025-02-06')
  })

  it('reads the paging fields of a response', () => {
    expect(readPage({ totalResults: 2500, startIndex: 0, resultsPerPage: 2000, vulnerabilities: [] })).toMatchObject({ totalResults: 2500 })
    expect(readPage({ message: 'error' })).toBeNull()
  })

  it('builds the query without the version, with noRejected as a bare flag', () => {
    const query = nvdQuery('a:notepad-plus-plus:notepad\\+\\+', { startIndex: 2000 })
    expect(query).toBe('virtualMatchString=cpe%3A2.3%3Aa%3Anotepad-plus-plus%3Anotepad%5C%2B%5C%2B&resultsPerPage=2000&startIndex=2000&noRejected')
    const incremental = nvdQuery('a:7-zip:7-zip', {
      startIndex: 0,
      lastModStart: new Date('2026-12-01T00:00:00Z'),
      lastModEnd: new Date('2026-12-22T00:00:00Z')
    })
    expect(incremental).toContain('lastModStartDate=2026-12-01T00%3A00%3A00.000%2B00%3A00')
    expect(incremental).not.toContain('noRejected')
  })
})
