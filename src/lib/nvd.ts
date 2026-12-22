// Turns the records of the NVD API 2.0 into the small form Vedetta keeps:
// no references, no weaknesses, only the configurations that name the
// product being checked. Used by the Electron side before caching.

import type { Configuration, CpeMatch, CveRecord, Cvss } from './types.ts'

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown, max = 2000): string => (typeof value === 'string' ? value.slice(0, max) : '')
const optional = (value: unknown, max = 200): string | null => (typeof value === 'string' && value ? value.slice(0, max) : null)

// Which CVSS to show. Version 3.1 first because the thresholds of the levels
// (7 high, 9 critical) were set on it; then 4.0, 3.0 and 2.0. Within a
// version NVD's own analysis (Primary) comes before the publisher's.
const METRICS = ['cvssMetricV31', 'cvssMetricV40', 'cvssMetricV30', 'cvssMetricV2'] as const

function pickCvss(metrics: unknown): Cvss | null {
  if (!isObject(metrics)) return null
  for (const key of METRICS) {
    const list = metrics[key]
    if (!Array.isArray(list) || list.length === 0) continue
    const sorted = list.filter(isObject).toSorted((a, b) => (a.type === 'Primary' ? -1 : 0) - (b.type === 'Primary' ? -1 : 0))
    for (const metric of sorted) {
      const data = metric.cvssData
      if (!isObject(data) || typeof data.baseScore !== 'number') continue
      return {
        score: data.baseScore,
        severity: text(data.baseSeverity ?? metric.baseSeverity, 20).toUpperCase(),
        version: text(data.version, 10),
        vector: text(data.vectorString, 200),
        type: text(metric.type, 20),
        source: text(metric.source, 100)
      }
    }
  }
  return null
}

function cleanMatch(value: unknown): CpeMatch | null {
  if (!isObject(value) || typeof value.criteria !== 'string') return null
  const match: CpeMatch = { vulnerable: value.vulnerable === true, criteria: value.criteria.slice(0, 300) }
  for (const key of ['versionStartIncluding', 'versionStartExcluding', 'versionEndIncluding', 'versionEndExcluding'] as const) {
    if (typeof value[key] === 'string') match[key] = (value[key] as string).slice(0, 100)
  }
  return match
}

function cleanConfigurations(value: unknown): Configuration[] {
  if (!Array.isArray(value)) return []
  const configs: Configuration[] = []
  for (const config of value) {
    if (!isObject(config) || !Array.isArray(config.nodes)) continue
    const nodes = config.nodes.filter(isObject).map(node => ({
      operator: text(node.operator, 5) || 'OR',
      ...(node.negate === true ? { negate: true } : {}),
      cpeMatch: (Array.isArray(node.cpeMatch) ? node.cpeMatch : []).map(cleanMatch).filter((m): m is CpeMatch => m !== null)
    }))
    configs.push({
      ...(typeof config.operator === 'string' ? { operator: config.operator } : {}),
      ...(config.negate === true ? { negate: true } : {}),
      nodes
    })
  }
  return configs
}

// productNeedle: the "part:vendor:product" being synced. Configurations that do
// not mention it are dropped, so a CVE shared by many products stays small.
export function reduceCve(raw: unknown, productNeedle: string | null): CveRecord | null {
  const cve = isObject(raw) && isObject(raw.cve) ? raw.cve : raw
  if (!isObject(cve) || typeof cve.id !== 'string' || !/^CVE-\d{4}-\d{4,}$/.test(cve.id)) return null

  const descriptions = Array.isArray(cve.descriptions) ? cve.descriptions.filter(isObject) : []
  const english = descriptions.find(d => d.lang === 'en') ?? descriptions[0]

  let configurations = cleanConfigurations(cve.configurations)
  if (productNeedle) {
    const needle = `cpe:2.3:${productNeedle}:`
    configurations = configurations.filter(config =>
      config.nodes.some(node => node.cpeMatch.some(match => match.criteria.startsWith(needle)))
    )
  }

  const added = optional(cve.cisaExploitAdd, 20)
  return {
    id: cve.id,
    published: text(cve.published, 40),
    lastModified: text(cve.lastModified, 40),
    status: text(cve.vulnStatus, 40),
    description: text(english?.value, 600),
    cvss: pickCvss(cve.metrics),
    nvdKev: added
      ? {
          added,
          due: optional(cve.cisaActionDue, 20),
          action: optional(cve.cisaRequiredAction, 600),
          name: optional(cve.cisaVulnerabilityName, 200)
        }
      : null,
    configurations
  }
}

export interface NvdPage {
  totalResults: number
  startIndex: number
  resultsPerPage: number
  vulnerabilities: unknown[]
}

const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

export function readPage(raw: unknown): NvdPage | null {
  if (!isObject(raw) || !Array.isArray(raw.vulnerabilities)) return null
  return {
    totalResults: number(raw.totalResults),
    startIndex: number(raw.startIndex),
    resultsPerPage: number(raw.resultsPerPage),
    vulnerabilities: raw.vulnerabilities
  }
}

// NVD wants dates with an explicit offset: 2026-12-22T10:00:00.000+00:00
export function nvdDate(date: Date): string {
  return date.toISOString().replace('Z', '+00:00')
}

// The query part of a request. virtualMatchString takes the product without
// version, so NVD learns which products are checked but not which versions.
export function nvdQuery(product: string, options: { startIndex: number; lastModStart?: Date; lastModEnd?: Date }): string {
  const params = [
    `virtualMatchString=${encodeURIComponent(`cpe:2.3:${product}`)}`,
    `resultsPerPage=2000`,
    `startIndex=${options.startIndex}`
  ]
  if (options.lastModStart && options.lastModEnd) {
    params.push(`lastModStartDate=${encodeURIComponent(nvdDate(options.lastModStart))}`)
    params.push(`lastModEndDate=${encodeURIComponent(nvdDate(options.lastModEnd))}`)
  } else {
    // A flag without value, as the NVD documentation writes it
    params.push('noRejected')
  }
  return params.join('&')
}
