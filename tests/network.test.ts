// The Electron side cannot start here, so its download code runs with a
// stand-in for the electron module: a temporary user folder and a fetch
// that answers like NVD, CISA, FIRST and endoflife.date.

import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { rawRecord } from './helpers.ts'

const folder = mkdtempSync(join(tmpdir(), 'vedetta-'))
const calls: string[] = []
let responder: (url: string, init?: RequestInit) => Response = () => new Response('{}', { status: 500 })

vi.mock('electron', () => ({
  app: { getPath: () => folder },
  net: {
    fetch: async (url: string, init?: RequestInit) => {
      calls.push(url)
      return responder(url, init)
    }
  }
}))

const { epssScores, eolProduct, kevCatalog, nvdProduct } = await import('../electron/network.ts')

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const page = (records: unknown[]) =>
  json({ resultsPerPage: records.length, startIndex: 0, totalResults: records.length, vulnerabilities: records.map(cve => ({ cve })) })

beforeEach(() => {
  calls.length = 0
})

afterAll(() => rmSync(folder, { recursive: true, force: true }))

describe('NVD', () => {
  it('pages through the results, keeps only the product and caches them', async () => {
    const putty = rawRecord('CVE-2024-31497')
    const other = rawRecord('CVE-2025-0411')
    responder = url => {
      const start = Number(new URL(url).searchParams.get('startIndex'))
      return json({ resultsPerPage: 1, startIndex: start, totalResults: 2, vulnerabilities: [{ cve: start === 0 ? putty : other }] })
    }
    const progress: unknown[] = []
    const result = await nvdProduct({ part: 'a', vendor: 'putty', product: 'putty' }, 'a-test-key-123456', p => progress.push(p))

    expect(calls).toHaveLength(2)
    expect(calls[0]).toContain('virtualMatchString=cpe%3A2.3%3Aa%3Aputty%3Aputty')
    expect(calls[0]).toContain('noRejected')
    // The 7-Zip record does not mention PuTTY: nothing of it is kept
    expect(result.cves.map(c => c.id)).toEqual(['CVE-2024-31497'])
    expect(result.fromCache).toBe(false)
    expect(progress).toContainEqual({ kind: 'nvd-page', target: 'a:putty:putty', page: 2, pages: 2 })

    calls.length = 0
    const again = await nvdProduct({ part: 'a', vendor: 'putty', product: 'putty' }, null, () => {})
    expect(calls).toHaveLength(0)
    expect(again.fromCache).toBe(true)
  })

  it('sends the API key in a header, never in the address', async () => {
    let headers: Headers | null = null
    responder = (_url, init) => {
      headers = new Headers(init?.headers)
      return json({ resultsPerPage: 0, startIndex: 0, totalResults: 0, vulnerabilities: [] })
    }
    await nvdProduct({ part: 'a', vendor: 'winscp', product: 'winscp' }, 'a-test-key-123456', () => {})
    expect(calls[0]).not.toContain('a-test-key-123456')
    expect((headers as Headers | null)?.get('apiKey')).toBe('a-test-key-123456')
  })

  it('after 12 hours downloads only the changes, and drops rejected records', async () => {
    const keepass = rawRecord('CVE-2023-32784') as Record<string, unknown>
    responder = () => page([keepass])
    const target = { part: 'a' as const, vendor: 'keepass', product: 'keepass' }
    await nvdProduct(target, 'a-test-key-123456', () => {})

    // Two days later
    const file = join(folder, 'cache', 'nvd', `${createHash('sha256').update('a:keepass:keepass').digest('hex').slice(0, 32)}.json`)
    const cached = JSON.parse(readFileSync(file, 'utf8'))
    writeFileSync(file, JSON.stringify({ ...cached, syncedAt: new Date(Date.now() - 2 * 86_400_000).toISOString() }))

    calls.length = 0
    responder = () => page([{ ...keepass, vulnStatus: 'Rejected' }])
    const result = await nvdProduct(target, 'a-test-key-123456', () => {})
    expect(calls[0]).toContain('lastModStartDate=')
    expect(calls[0]).not.toContain('noRejected')
    expect(result.cves).toEqual([])
  })

  it('reports a clear error when NVD refuses the request', async () => {
    responder = () => json({}, 404)
    await expect(nvdProduct({ part: 'a', vendor: 'vlc', product: 'never_synced' }, 'a-test-key-123456', () => {})).rejects.toThrow(
      "L'NVD ha risposto con un errore."
    )
  })
})

describe('KEV', () => {
  it('falls back to the copy CISA keeps on GitHub', async () => {
    const subset = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'kev-subset.json'), 'utf8'))
    responder = url => (url.includes('cisa.gov') ? json({}, 503) : json(subset))
    const kev = await kevCatalog()
    expect(calls.map(url => new URL(url).host)).toEqual(['www.cisa.gov', 'raw.githubusercontent.com'])
    expect(kev.catalogVersion).toBe('2026.12.18')
  })
})

describe('EPSS', () => {
  it('asks only valid CVE ids, 100 at a time, and caches the answer', async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `CVE-2025-${String(10000 + i)}`)
    responder = url => {
      const asked = (new URL(url).searchParams.get('cve') ?? '').split(',')
      return json({ status: 'OK', data: asked.map(cve => ({ cve, epss: '0.01', percentile: '0.5', date: '2026-12-21' })) })
    }
    const scores = await epssScores([...ids, 'not-a-cve', 'CVE-2025-10000'])
    expect(calls).toHaveLength(2)
    expect(scores).toHaveLength(150)
    calls.length = 0
    await epssScores(ids.slice(0, 10))
    expect(calls).toHaveLength(0)
  })
})

describe('endoflife.date', () => {
  it('accepts only the products Vedetta uses', async () => {
    await expect(eolProduct('../../etc')).rejects.toThrow('Prodotto non valido.')
    responder = () => json({ result: { name: 'python', releases: [{ name: '3.8', isEol: true, eolFrom: '2024-10-07' }] } })
    const python = await eolProduct('python')
    expect(calls[0]).toBe('https://endoflife.date/api/v1/products/python')
    expect(python.releases[0]).toMatchObject({ name: '3.8', eolFrom: '2024-10-07' })
  })
})
