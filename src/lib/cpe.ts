// Reads the applicability statements of an NVD record ("configurations")
// and decides whether one installed program is affected.
//
// The rules, in short:
// - only criteria marked vulnerable for our product count;
// - an AND configuration also needs its platform nodes: a node that lists
//   only non-Windows systems (macOS, Linux, Android) does not apply here;
// - a range (versionStart/End) is compared with the installed version;
// - an exact version must be equal, and pre-releases (update field such as
//   "beta1") are skipped;
// - criteria with version "-" or "*" and no range say nothing about the
//   installed version: they are counted apart, never as a hit.

import type { Configuration, ConfigNode, CpeMatch } from './types.ts'
import { compareVersions, parseVersion, type Version } from './version.ts'

export interface Cpe {
  part: string
  vendor: string
  product: string
  version: string
  update: string
  edition: string
  language: string
  swEdition: string
  targetSw: string
  targetHw: string
  other: string
}

// Splits "cpe:2.3:a:notepad-plus-plus:notepad\+\+:..." on the colons that are
// not escaped. Names stay escaped, as NVD writes them.
export function parseCpe(text: string): Cpe | null {
  const prefix = 'cpe:2.3:'
  if (!text.startsWith(prefix)) return null
  const fields: string[] = []
  let current = ''
  for (let i = prefix.length; i < text.length; i++) {
    const char = text[i]
    if (char === '\\' && i + 1 < text.length) {
      current += char + text[i + 1]
      i++
    } else if (char === ':') {
      fields.push(current)
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current)
  if (fields.length !== 11) return null
  const [part, vendor, product, version, update, edition, language, swEdition, targetSw, targetHw, other] = fields
  return { part, vendor, product, version, update, edition, language, swEdition, targetSw, targetHw, other }
}

export function unescapeCpe(value: string): string {
  return value.replace(/\\(.)/g, '$1')
}

export interface ProductRef {
  part: string
  vendor: string
  product: string
}

export interface EditionRule {
  // The sw_edition of the installed program ("esr", "-", "classic"...)
  value: string
  // For Adobe and OpenVPN a criterion with "-" does not name an edition, so it applies to all
  dashMatchesAll: boolean
}

export interface EvalTarget {
  products: ProductRef[]
  version: Version
  edition: EditionRule | null
  // Architecture of the program, when known: the criteria of Windows list x64, x86 and arm64 separately
  hw: 'x64' | 'x86' | 'arm64' | null
}

export interface Evaluation {
  affected: boolean
  // The record names our product only with "-" or an open "*": it says nothing about versions
  unversioned: boolean
  fixedIn: string | null
  fixedAfter: string | null
}

const ANY = new Set(['*', '', '-'])

// target_sw values of systems that are not Windows
const OTHER_SYSTEMS = /^(mac_?os(_x)?|macos|iphone_os|ipados|ios|android|linux|linux_kernel|chrome_?os|unix|freebsd)$/

function isOurs(cpe: Cpe, target: EvalTarget): boolean {
  return target.products.some(p => p.part === cpe.part && p.vendor === cpe.vendor && p.product === cpe.product)
}

function editionMatches(cpe: Cpe, rule: EditionRule | null): boolean {
  if (!rule) return true
  const value = cpe.swEdition
  if (value === '*' || value === '' || value === rule.value) return true
  return value === '-' && rule.dashMatchesAll
}

function hwMatches(cpe: Cpe, hw: EvalTarget['hw']): boolean {
  if (!hw || ANY.has(cpe.targetHw)) return true
  return cpe.targetHw === hw
}

function runsOnWindows(cpe: Cpe): boolean {
  if (ANY.has(cpe.targetSw)) return true
  if (cpe.targetSw.includes('windows')) return true
  return !OTHER_SYSTEMS.test(cpe.targetSw)
}

function versionOf(text: string | undefined): Version | null {
  return text === undefined ? null : parseVersion(unescapeCpe(text))
}

interface CriterionResult {
  match: boolean
  unversioned: boolean
  fixedIn: string | null
  fixedAfter: string | null
}

function checkCriterion(match: CpeMatch, cpe: Cpe, target: EvalTarget): CriterionResult {
  const miss = { match: false, unversioned: false, fixedIn: null, fixedAfter: null }
  if (!editionMatches(cpe, target.edition) || !hwMatches(cpe, target.hw) || !runsOnWindows(cpe)) return miss

  const bounds = [match.versionStartIncluding, match.versionStartExcluding, match.versionEndIncluding, match.versionEndExcluding]
  const hasRange = bounds.some(bound => bound !== undefined)

  if (cpe.version === '*' || cpe.version === '') {
    if (!hasRange) return { ...miss, unversioned: true }
    const parsed = bounds.map(versionOf)
    // A bound that cannot be read makes the whole range unreadable
    if (bounds.some((bound, i) => bound !== undefined && parsed[i] === null)) return miss
    const [startIn, startEx, endIn, endEx] = parsed
    const v = target.version
    if (startIn && compareVersions(v, startIn) < 0) return miss
    if (startEx && compareVersions(v, startEx) <= 0) return miss
    if (endIn && compareVersions(v, endIn) > 0) return miss
    if (endEx && compareVersions(v, endEx) >= 0) return miss
    return {
      match: true,
      unversioned: false,
      fixedIn: match.versionEndExcluding ? unescapeCpe(match.versionEndExcluding) : null,
      fixedAfter: match.versionEndIncluding ? unescapeCpe(match.versionEndIncluding) : null
    }
  }

  if (cpe.version === '-') return { ...miss, unversioned: true }

  // Exact version: pre-releases and service packs are not what Windows reports
  if (!ANY.has(cpe.update)) return miss
  const exact = parseVersion(unescapeCpe(cpe.version))
  if (!exact || compareVersions(exact, target.version) !== 0) return miss
  return { match: true, unversioned: false, fixedIn: null, fixedAfter: null }
}

interface NodeResult {
  match: boolean
  unversioned: boolean
  fixedIn: string | null
  fixedAfter: string | null
}

function checkOurNode(node: ConfigNode, target: EvalTarget): NodeResult {
  const result: NodeResult = { match: false, unversioned: false, fixedIn: null, fixedAfter: null }
  for (const match of node.cpeMatch) {
    if (!match.vulnerable) continue
    const cpe = parseCpe(match.criteria)
    if (!cpe || !isOurs(cpe, target)) continue
    const r = checkCriterion(match, cpe, target)
    if (r.unversioned) result.unversioned = true
    if (!r.match) continue
    result.match = true
    result.fixedIn = highest(result.fixedIn, r.fixedIn)
    result.fixedAfter = highest(result.fixedAfter, r.fixedAfter)
  }
  return result
}

// A node of only platforms (all criteria not vulnerable): does Windows satisfy it?
function platformAllowsWindows(node: ConfigNode): boolean {
  let onlySystems = true
  for (const match of node.cpeMatch) {
    const cpe = parseCpe(match.criteria)
    if (!cpe) continue
    if (cpe.vendor === 'microsoft' && cpe.product.startsWith('windows')) return true
    if (cpe.part === 'a') onlySystems = false
  }
  // Only other systems (macOS, Linux, Android...): not this PC.
  // A program as platform ("with Java") cannot be checked: it is kept.
  return !onlySystems
}

function highest(a: string | null, b: string | null): string | null {
  if (!a) return b
  if (!b) return a
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return a
  return compareVersions(pb, pa) > 0 ? b : a
}

export function evaluate(configurations: Configuration[], target: EvalTarget): Evaluation {
  const evaluation: Evaluation = { affected: false, unversioned: false, fixedIn: null, fixedAfter: null }

  for (const config of configurations) {
    const nodes = config.nodes ?? []
    const ours = nodes.filter(node =>
      node.cpeMatch.some(match => {
        if (!match.vulnerable) return false
        const cpe = parseCpe(match.criteria)
        return cpe !== null && isOurs(cpe, target)
      })
    )
    if (ours.length === 0) continue

    const results = ours.map(node => checkOurNode(node, target))
    if (results.some(r => r.unversioned && !r.match)) evaluation.unversioned = true

    let satisfied: boolean
    if (config.operator === 'AND' && nodes.length > 1) {
      satisfied = nodes.every(node => {
        if (node.negate) return true
        const index = ours.indexOf(node)
        if (index >= 0) return results[index].match
        if (node.cpeMatch.every(match => !match.vulnerable)) return platformAllowsWindows(node)
        // Another vulnerable product is also required: it cannot be checked here
        return false
      })
    } else {
      satisfied = results.some(r => r.match)
    }

    if (!satisfied) continue
    evaluation.affected = true
    for (const r of results) {
      if (!r.match) continue
      evaluation.fixedIn = highest(evaluation.fixedIn, r.fixedIn)
      evaluation.fixedAfter = highest(evaluation.fixedAfter, r.fixedAfter)
    }
  }

  if (evaluation.affected) evaluation.unversioned = false
  return evaluation
}
