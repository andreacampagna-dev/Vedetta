// Readers for the KEV catalog (CISA), EPSS (FIRST) and endoflife.date.
// They accept the published JSON and keep only checked, size-limited fields.

import type { EolProduct, EolRelease, EpssScore, KevCatalog, KevEntry } from './types.ts'

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const str = (value: unknown, max = 300): string => (typeof value === 'string' ? value.slice(0, max) : '')
const strOrNull = (value: unknown, max = 300): string | null => (typeof value === 'string' && value ? value.slice(0, max) : null)
const CVE_ID = /^CVE-\d{4}-\d{4,}$/

export function readKev(raw: unknown): KevCatalog | null {
  if (!isObject(raw) || !Array.isArray(raw.vulnerabilities)) return null
  const entries: KevEntry[] = []
  for (const item of raw.vulnerabilities) {
    if (!isObject(item) || typeof item.cveID !== 'string' || !CVE_ID.test(item.cveID)) continue
    entries.push({
      cve: item.cveID,
      vendor: str(item.vendorProject, 100),
      product: str(item.product, 100),
      name: str(item.vulnerabilityName, 200),
      added: str(item.dateAdded, 20),
      due: strOrNull(item.dueDate, 20),
      action: str(item.requiredAction, 600),
      ransomware: str(item.knownRansomwareCampaignUse, 20),
      notes: str(item.notes, 600)
    })
  }
  if (entries.length === 0) return null
  return {
    catalogVersion: str(raw.catalogVersion, 40),
    dateReleased: str(raw.dateReleased, 40),
    count: entries.length,
    entries
  }
}

// EPSS sends the numbers as text ("0.943580000")
export function readEpss(raw: unknown): EpssScore[] {
  if (!isObject(raw) || !Array.isArray(raw.data)) return []
  const scores: EpssScore[] = []
  for (const item of raw.data) {
    if (!isObject(item) || typeof item.cve !== 'string' || !CVE_ID.test(item.cve)) continue
    const epss = Number.parseFloat(str(item.epss, 30))
    const percentile = Number.parseFloat(str(item.percentile, 30))
    if (!Number.isFinite(epss) || epss < 0 || epss > 1) continue
    scores.push({
      cve: item.cve,
      epss,
      percentile: Number.isFinite(percentile) ? percentile : 0,
      date: str(item.date, 20)
    })
  }
  return scores
}

// endoflife.date API v1: { result: { name, releases: [...] } }
export function readEol(raw: unknown, product: string): EolProduct | null {
  const result = isObject(raw) && isObject(raw.result) ? raw.result : null
  if (!result || !Array.isArray(result.releases)) return null
  const releases: EolRelease[] = []
  for (const item of result.releases) {
    if (!isObject(item) || typeof item.name !== 'string') continue
    const latest = isObject(item.latest) ? item.latest : null
    releases.push({
      name: item.name.slice(0, 60),
      label: strOrNull(item.label, 80),
      releaseDate: strOrNull(item.releaseDate, 20),
      isEol: item.isEol === true,
      eolFrom: strOrNull(item.eolFrom, 20),
      eoesFrom: strOrNull(item.eoesFrom, 20),
      latest: latest ? strOrNull(latest.name, 60) : null
    })
  }
  return { product, releases }
}

// Keeps letters, digits and dots: "11 25H2 (W)" and "11-25h2-w" both become "1125h2w",
// while "3.1" and "3.10" stay different
const normal = (text: string) => text.toLowerCase().replace(/[^a-z0-9.]/g, '')

const names = (release: EolRelease) => (release.label ? [release.name, release.label] : [release.name])

// Finds the release among the names Vedetta expects ("11 25H2 (W)", "3.8").
// endoflife.date has both a short name ("11-25h2-w") and a label, so both are tried.
// Last, a name that starts with the wanted one ("2025" for "2025 (LTSC)") is
// accepted only when a single release fits.
export function findRelease(product: EolProduct, wanted: string[]): EolRelease | null {
  for (const want of wanted) {
    const exact = product.releases.find(r => names(r).includes(want))
    if (exact) return exact
    const loose = product.releases.find(r => names(r).some(n => normal(n) === normal(want)))
    if (loose) return loose
  }
  for (const want of wanted) {
    const starts = product.releases.filter(r => names(r).some(n => normal(n).startsWith(normal(want))))
    if (starts.length === 1) return starts[0]
  }
  return null
}

// A release is over when its end date has passed. The date is checked again
// here because the file may have been downloaded days ago.
export function releaseIsOver(release: EolRelease, today: string): boolean {
  if (release.eolFrom) return release.eolFrom <= today
  return release.isEol
}
