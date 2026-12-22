// What a check adds to the history: its point (verdict and counts) and, by
// comparing it with the check before, what changed on the PC, in words.

import { LEVEL_WORD, plural } from './format.ts'
import type { EventKind, HistoryEvent, HistoryPoint } from './history.ts'
import { normalizeName } from './risk.ts'
import type { AcceptedRisk, Assessment, Level, Report } from './types.ts'
import { countLevels, isAccepted, verdict } from './verdict.ts'

const PROBLEMS = new Set<Level>(['critico', 'alto', 'medio'])
export const isProblem = (level: Level) => PROBLEMS.has(level)

// The same program across checks: Windows, or the name without its version
export function identity(item: Assessment): string {
  if (item.kind === 'os') return 'os'
  return normalizeName(item.name) || item.name.trim().toLowerCase()
}

// The name to show without the version some programs write in it
// ("GIMP 3.0.2" -> "GIMP"): the events say the version apart
export function programLabel(name: string, version: string | null, catalogLabel: string | null = null): string {
  if (catalogLabel) return catalogLabel
  if (!version) return name
  const short = version.replace(/(\.0)+$/, '')
  const plain = name
    .replace(version, ' ')
    .replace(short, ' ')
    .replace(/\s+-\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return plain || name
}

export function itemLabel(item: Assessment): string {
  if (item.kind === 'os') return 'Windows'
  return programLabel(item.name, item.version, item.catalog?.label ?? null)
}

const versionOf = (item: Assessment) => (item.kind === 'os' ? item.comparedVersion : item.version)

const word = (level: Level) => LEVEL_WORD[level].toLowerCase()

export function makeEvent(
  at: string,
  kind: EventKind,
  id: string,
  name: string,
  text: string,
  level: Level | null = null,
  ok: boolean | null = null
): HistoryEvent {
  return { at, kind, id, name, text, level, ok }
}

export function pointOf(report: Report, accepted: AcceptedRisk[], day: string): HistoryPoint {
  const open = report.items.filter(item => !isAccepted(item, accepted, day))
  const result = verdict(open)
  return {
    at: report.checkedAt,
    level: result.level,
    title: result.title,
    counts: countLevels(open),
    accepted: report.items.length - open.length,
    problems: open.filter(item => isProblem(item.level)).map(item => ({ id: identity(item), name: itemLabel(item), level: item.level })),
    windows: report.items.find(item => item.kind === 'os')?.comparedVersion ?? null
  }
}

function groupById(items: Assessment[]): Map<string, Assessment[]> {
  const groups = new Map<string, Assessment[]>()
  for (const item of items) groups.set(identity(item), [...(groups.get(identity(item)) ?? []), item])
  return groups
}

// Two copies of the same program (two Pythons...) are matched by version first
function pair(before: Assessment[], after: Assessment[]) {
  const left = [...before]
  const right: Assessment[] = []
  const pairs: [Assessment, Assessment][] = []
  for (const item of after) {
    const index = left.findIndex(old => versionOf(old) === versionOf(item))
    if (index >= 0) pairs.push([left.splice(index, 1)[0], item])
    else right.push(item)
  }
  while (left.length && right.length) pairs.push([left.shift() as Assessment, right.shift() as Assessment])
  return { pairs, removed: left, added: right }
}

function levelChange(at: string, id: string, before: Assessment, after: Assessment): HistoryEvent | null {
  const name = itemLabel(after)
  // "Non valutabile" is not news: a failed download must not look like a fix
  if (before.level === after.level || after.level === 'na' || after.pending) return null
  if (isProblem(after.level) && !isProblem(before.level)) {
    return makeEvent(at, 'nuovo', id, name, `${name} passa al livello ${word(after.level)}. ${after.reason}`, after.level)
  }
  if (isProblem(before.level) && !isProblem(after.level)) {
    const now = after.level === 'ok' ? 'ora è in regola' : 'resta solo un rischio basso'
    return makeEvent(at, 'risolto', id, name, `${name} non è più a livello ${word(before.level)}: ${now}.`, after.level)
  }
  if (isProblem(before.level) && isProblem(after.level)) {
    const worse = ['critico', 'alto', 'medio'].indexOf(after.level) < ['critico', 'alto', 'medio'].indexOf(before.level)
    const text = `${name} passa da ${word(before.level)} a ${word(after.level)}.${worse ? ` ${after.reason}` : ''}`
    return makeEvent(at, 'livello', id, name, text, after.level)
  }
  return null
}

const ORDER: EventKind[] = ['primo', 'nuovo', 'livello', 'windows', 'risolto', 'aggiornato', 'installato', 'rimosso', 'winget', 'accettato', 'revocato']
const collator = new Intl.Collator('it-IT', { sensitivity: 'base', numeric: true })

export function diffReports(before: Report | null, after: Report): HistoryEvent[] {
  const at = after.checkedAt
  if (!before) {
    const programs = after.items.filter(item => item.kind === 'program').length
    return [makeEvent(at, 'primo', 'pc', 'Primo controllo', `Primo controllo con Vedetta: ${programs} ${plural(programs, 'programma', 'programmi')}.`)]
  }

  const old = groupById(before.items)
  const now = groupById(after.items)
  const events: HistoryEvent[] = []
  for (const id of new Set([...old.keys(), ...now.keys()])) {
    const { pairs, removed, added } = pair(old.get(id) ?? [], now.get(id) ?? [])
    for (const [was, is] of pairs) {
      const name = itemLabel(is)
      const from = versionOf(was)
      const to = versionOf(is)
      if (to && from !== to) {
        if (is.kind === 'os') events.push(makeEvent(at, 'windows', id, name, `Windows passa alla build ${to.split('.').slice(2).join('.')}.`, is.level))
        else events.push(makeEvent(at, 'aggiornato', id, name, from ? `${name} passa dalla versione ${from} alla ${to}.` : `${name} ora è alla versione ${to}.`, is.level))
      }
      const change = levelChange(at, id, was, is)
      if (change) events.push(change)
    }
    for (const was of removed) {
      const name = itemLabel(was)
      const version = versionOf(was) ? ` ${versionOf(was)}` : ''
      const extra = isProblem(was.level) ? ` Era a livello ${word(was.level)}.` : ''
      events.push(makeEvent(at, 'rimosso', id, name, `${name}${version} non è più installato.${extra}`, null))
    }
    for (const is of added) {
      const name = itemLabel(is)
      const version = versionOf(is) ? ` ${versionOf(is)}` : ''
      const extra = isProblem(is.level) ? ` È a livello ${word(is.level)}. ${is.reason}` : ''
      events.push(makeEvent(at, 'installato', id, name, `Installato ${name}${version}.${extra}`, is.level))
    }
  }
  return events.toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || collator.compare(a.name, b.name))
}

// ---- For the chart and the summaries ----

const localDay = (iso: string) => {
  const date = new Date(iso)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// The last check of each day: several checks in one day make one bar
export function dailyPoints(points: HistoryPoint[]): HistoryPoint[] {
  const days = new Map<string, HistoryPoint>()
  for (const point of points.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at))) days.set(localDay(point.at), point)
  return [...days.values()]
}

export const openProblems = (point: HistoryPoint) => point.counts.critico + point.counts.alto + point.counts.medio

export interface EventDay {
  day: string
  events: HistoryEvent[]
}

// The timeline of the Storico section, newest day first
export function eventsByDay(events: HistoryEvent[]): EventDay[] {
  const days: EventDay[] = []
  for (const event of events.toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const day = localDay(event.at)
    const last = days.at(-1)
    if (last?.day === day) last.events.push(event)
    else days.push({ day, events: [event] })
  }
  return days
}
