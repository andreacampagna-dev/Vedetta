// Everything Vedetta downloads, with a cache in the user folder.
//
// Only four services are contacted, always with addresses built here from
// checked values: NVD (vulnerabilities), CISA (KEV catalog, with the copy
// CISA keeps on GitHub as a fallback), FIRST (EPSS) and endoflife.date.

import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, net } from 'electron'
import { readEol, readEpss, readKev } from '../src/lib/feeds.ts'
import { nvdQuery, readPage, reduceCve } from '../src/lib/nvd.ts'
import type { CveRecord, EolProduct, EpssScore, KevCatalog, NvdResult, NvdTarget, Progress } from '../src/lib/types.ts'

const HOURS = 3_600_000
const NVD_FRESH = 12 * HOURS
// lastModStartDate/EndDate accept at most 120 days: older caches are downloaded again in full
const NVD_INCREMENTAL_LIMIT = 110 * 24 * HOURS
const KEV_FRESH = 12 * HOURS
const EPSS_FRESH = 24 * HOURS
const EOL_FRESH = 7 * 24 * HOURS

const KEV_URLS = [
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
  'https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json'
]

export const EOL_PRODUCTS = new Set(['windows', 'windows-server', 'python', 'nodejs', 'office'])
const CVE_ID = /^CVE-\d{4}-\d{4,}$/
const NAME = /^[a-z0-9._\\+-]{1,80}$/i

export class NetworkError extends Error {
  readonly details: string
  constructor(message: string, details: string) {
    super(message)
    this.details = details
  }
}

const cacheDir = () => join(app.getPath('userData'), 'cache')
const fileName = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 32)

async function readCache<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch {
    return null
  }
}

async function writeCache(path: string, value: unknown) {
  await mkdir(join(path, '..'), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  await writeFile(temp, JSON.stringify(value))
  await rename(temp, path)
}

export async function clearCache() {
  await rm(cacheDir(), { recursive: true, force: true })
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

interface GetOptions {
  headers?: Record<string, string>
  timeoutMs: number
  maxBytes: number
}

async function getJson(url: string, options: GetOptions): Promise<{ status: number; body: unknown }> {
  let response: Response
  try {
    response = await net.fetch(url, {
      headers: { Accept: 'application/json', ...options.headers },
      signal: AbortSignal.timeout(options.timeoutMs),
      // No cookies or saved logins: only the public data
      credentials: 'omit',
      bypassCustomProtocolHandlers: true
    } as RequestInit)
  } catch (error) {
    throw new NetworkError('Connessione non riuscita.', `${new URL(url).host}: ${(error as Error).message}`)
  }
  if (!response.ok) return { status: response.status, body: null }
  const declared = Number(response.headers.get('content-length') ?? 0)
  if (declared > options.maxBytes) throw new NetworkError('Risposta troppo grande.', new URL(url).host)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength > options.maxBytes) throw new NetworkError('Risposta troppo grande.', new URL(url).host)
  try {
    return { status: response.status, body: JSON.parse(new TextDecoder().decode(buffer)) }
  } catch {
    throw new NetworkError('Risposta non leggibile.', new URL(url).host)
  }
}

// ---- NVD ----

// Without a key NVD accepts 5 requests every 30 seconds, with a key 50:
// the requests are spaced out accordingly, one at a time.
let queue: Promise<unknown> = Promise.resolve()
let lastRequest = 0

function nvdTurn<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task)
  queue = next.catch(() => undefined)
  return next
}

type Report = (progress: Progress) => void

async function nvdRequest(target: string, query: string, apiKey: string | null, report: Report): Promise<unknown> {
  const spacing = apiKey ? 700 : 6500
  const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?${query}`
  for (let attempt = 0; attempt < 4; attempt++) {
    const gap = lastRequest + spacing - Date.now()
    if (gap > 0) {
      if (gap > 1500) report({ kind: 'nvd-wait', target, seconds: Math.ceil(gap / 1000) })
      await wait(gap)
    }
    lastRequest = Date.now()
    let result: { status: number; body: unknown }
    try {
      result = await getJson(url, {
        headers: apiKey ? { apiKey } : {},
        timeoutMs: 120_000,
        maxBytes: 300 * 1024 * 1024
      })
    } catch (error) {
      if (attempt === 3) throw error
      result = { status: 0, body: null }
    }
    if (result.status === 200) return result.body
    // 403 and 429: too many requests; 5xx: NVD busy. Both pass after a pause.
    if (![0, 403, 429, 500, 502, 503, 504].includes(result.status) || attempt === 3) {
      const hint = result.status === 403 && apiKey ? ' Controlla la chiave API NVD nelle impostazioni.' : ''
      throw new NetworkError(`L'NVD ha risposto con un errore.${hint}`, `${target}: HTTP ${result.status}`)
    }
    const pause = [10, 30, 60][attempt] * 1000
    report({ kind: 'nvd-wait', target, seconds: pause / 1000 })
    await wait(pause)
  }
  throw new NetworkError("L'NVD non ha risposto.", target)
}

async function nvdAll(product: string, apiKey: string | null, report: Report, range?: { start: Date; end: Date }): Promise<CveRecord[]> {
  const records: CveRecord[] = []
  let startIndex = 0
  let total = Infinity
  let page = 1
  while (startIndex < total) {
    const query = nvdQuery(product, { startIndex, lastModStart: range?.start, lastModEnd: range?.end })
    const body = await nvdTurn(() => nvdRequest(product, query, apiKey, report))
    const parsed = readPage(body)
    if (!parsed) throw new NetworkError("La risposta dell'NVD non ha il formato atteso.", product)
    total = parsed.totalResults
    const pages = Math.max(1, Math.ceil(total / (parsed.resultsPerPage || 2000)))
    report({ kind: 'nvd-page', target: product, page: Math.min(page, pages), pages })
    for (const raw of parsed.vulnerabilities) {
      const record = reduceCve(raw, product)
      if (record) records.push(record)
    }
    if (parsed.vulnerabilities.length === 0) break
    startIndex += parsed.vulnerabilities.length
    page++
  }
  return records
}

interface NvdCache {
  target: string
  syncedAt: string
  cves: CveRecord[]
}

export function checkTarget(value: unknown): NvdTarget {
  const target = value as NvdTarget
  if (
    typeof value !== 'object' ||
    value === null ||
    (target.part !== 'a' && target.part !== 'o') ||
    typeof target.vendor !== 'string' ||
    typeof target.product !== 'string' ||
    !NAME.test(target.vendor) ||
    !NAME.test(target.product)
  ) {
    throw new NetworkError('Prodotto non valido.', 'nvd')
  }
  return { part: target.part, vendor: target.vendor, product: target.product }
}

export async function nvdProduct(target: NvdTarget, apiKey: string | null, report: Report): Promise<NvdResult> {
  const key = `${target.part}:${target.vendor}:${target.product}`
  const path = join(cacheDir(), 'nvd', `${fileName(key)}.json`)
  const cached = await readCache<NvdCache>(path)
  const now = new Date()
  const age = cached ? now.getTime() - Date.parse(cached.syncedAt) : Infinity

  if (cached && age < NVD_FRESH) return { target: key, cves: cached.cves, syncedAt: cached.syncedAt, fromCache: true }

  try {
    let cves: CveRecord[]
    if (cached && age < NVD_INCREMENTAL_LIMIT) {
      // Only what changed since the last download (one day of overlap)
      const changed = await nvdAll(key, apiKey, report, { start: new Date(Date.parse(cached.syncedAt) - 24 * HOURS), end: now })
      const byId = new Map(cached.cves.map(cve => [cve.id, cve]))
      for (const cve of changed) {
        if (cve.status === 'Rejected' || cve.configurations.length === 0) byId.delete(cve.id)
        else byId.set(cve.id, cve)
      }
      cves = [...byId.values()]
    } else {
      cves = (await nvdAll(key, apiKey, report)).filter(cve => cve.configurations.length > 0)
    }
    const fresh: NvdCache = { target: key, syncedAt: now.toISOString(), cves }
    await writeCache(path, fresh)
    return { ...fresh, fromCache: false }
  } catch (error) {
    // Offline or NVD down: the last download is better than nothing, and its date is shown
    if (cached) return { target: key, cves: cached.cves, syncedAt: cached.syncedAt, fromCache: true }
    throw error
  }
}

// ---- KEV ----

export async function kevCatalog(): Promise<KevCatalog> {
  const path = join(cacheDir(), 'kev.json')
  const cached = await readCache<KevCatalog & { fetchedAt: string }>(path)
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < KEV_FRESH) return cached

  let lastError: unknown = null
  for (const url of KEV_URLS) {
    try {
      const { status, body } = await getJson(url, { timeoutMs: 60_000, maxBytes: 30 * 1024 * 1024 })
      const kev = status === 200 ? readKev(body) : null
      if (kev) {
        await writeCache(path, { ...kev, fetchedAt: new Date().toISOString() })
        return kev
      }
      lastError = new NetworkError('Il catalogo KEV non ha il formato atteso.', `${new URL(url).host}: HTTP ${status}`)
    } catch (error) {
      lastError = error
    }
  }
  if (cached) return cached
  throw lastError ?? new NetworkError('Catalogo KEV non disponibile.', 'cisa.gov')
}

// ---- EPSS ----

interface EpssCache {
  scores: Record<string, EpssScore & { fetchedAt: number }>
}

export async function epssScores(ids: unknown): Promise<EpssScore[]> {
  if (!Array.isArray(ids)) throw new NetworkError('Elenco CVE non valido.', 'epss')
  const wanted = [...new Set(ids.filter((id): id is string => typeof id === 'string' && CVE_ID.test(id)))].slice(0, 2000)
  const path = join(cacheDir(), 'epss.json')
  const cache = (await readCache<EpssCache>(path)) ?? { scores: {} }
  const now = Date.now()
  const missing = wanted.filter(id => !cache.scores[id] || now - cache.scores[id].fetchedAt > EPSS_FRESH)

  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100)
    const url = `https://api.first.org/data/v1/epss?cve=${chunk.join(',')}`
    const { status, body } = await getJson(url, { timeoutMs: 60_000, maxBytes: 5 * 1024 * 1024 })
    if (status !== 200) throw new NetworkError('Il servizio EPSS ha risposto con un errore.', `api.first.org: HTTP ${status}`)
    for (const score of readEpss(body)) cache.scores[score.cve] = { ...score, fetchedAt: now }
  }
  if (missing.length > 0) await writeCache(path, cache)
  return wanted
    .map(id => cache.scores[id])
    .filter(Boolean)
    .map(({ cve, epss, percentile, date }) => ({ cve, epss, percentile, date }))
}

// ---- endoflife.date ----

export async function eolProduct(product: unknown): Promise<EolProduct> {
  if (typeof product !== 'string' || !EOL_PRODUCTS.has(product)) throw new NetworkError('Prodotto non valido.', 'eol')
  const path = join(cacheDir(), 'eol', `${product}.json`)
  const cached = await readCache<EolProduct & { fetchedAt: string }>(path)
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < EOL_FRESH) return cached
  try {
    const { status, body } = await getJson(`https://endoflife.date/api/v1/products/${product}`, { timeoutMs: 30_000, maxBytes: 5 * 1024 * 1024 })
    const parsed = status === 200 ? readEol(body, product) : null
    if (!parsed) throw new NetworkError('Le date di fine supporto non sono disponibili.', `endoflife.date: HTTP ${status}`)
    await writeCache(path, { ...parsed, fetchedAt: new Date().toISOString() })
    return parsed
  } catch (error) {
    if (cached) return cached
    throw error
  }
}
