// Version numbers as programs write them in the registry are not tidy:
// "6.6.11 (23272)", "ad 9.6.4", "2.6.15-I001", "26.001.21346". Only the
// first run of dotted numbers counts; missing parts count as zero, so
// "24.09" equals "24.9.0".

export type Version = number[]

export function parseVersion(text: string | null | undefined): Version | null {
  if (!text) return null
  const found = /\d+(?:\.\d+)*/.exec(text)
  if (!found) return null
  const parts = found[0].split('.').map(part => Number.parseInt(part, 10))
  return parts.every(Number.isSafeInteger) ? parts : null
}

export function compareVersions(a: Version, b: Version): number {
  const length = Math.max(a.length, b.length)
  for (let i = 0; i < length; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff < 0 ? -1 : 1
  }
  return 0
}

// The newest of a list of version strings, or null if none can be read
export function newestVersion(list: string[]): string | null {
  let best: string | null = null
  let bestParsed: Version | null = null
  for (const text of list) {
    const parsed = parseVersion(text)
    if (!parsed) continue
    if (!bestParsed || compareVersions(parsed, bestParsed) > 0) {
      best = text
      bestParsed = parsed
    }
  }
  return best
}

export function formatVersion(version: Version): string {
  return version.join('.')
}
