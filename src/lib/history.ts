// The history kept between checks: one point per check (the verdict and its
// counts) and the events in between (problems found or solved, programs
// updated, installed, removed, actions taken in Vedetta).
//
// Plain data with no other imports: the Electron side uses readHistory to
// check the file before keeping it.

import { LEVELS, type Level } from './types.ts'

export type Counts = Record<Level, number>

export interface HistoryProblem {
  // Stable across versions: 'os' for Windows, otherwise the name without version
  id: string
  name: string
  level: Level
}

export interface HistoryPoint {
  at: string
  // The verdict of that check, accepted risks left out as on screen
  level: Level
  title: string
  counts: Counts
  accepted: number
  problems: HistoryProblem[]
  // The Windows build, as compared with the NVD data (10.0.26200.9711)
  windows: string | null
}

export type EventKind =
  | 'primo'
  | 'nuovo'
  | 'risolto'
  | 'livello'
  | 'aggiornato'
  | 'installato'
  | 'rimosso'
  | 'windows'
  | 'winget'
  | 'accettato'
  | 'revocato'

const EVENT_KINDS = new Set<EventKind>(['primo', 'nuovo', 'risolto', 'livello', 'aggiornato', 'installato', 'rimosso', 'windows', 'winget', 'accettato', 'revocato'])

export interface HistoryEvent {
  at: string
  kind: EventKind
  id: string
  name: string
  text: string
  // The level after the event, when it has one
  level: Level | null
  // Outcome of an action (WinGet), null for the others
  ok: boolean | null
}

export interface History {
  schema: 1
  points: HistoryPoint[]
  events: HistoryEvent[]
}

// About a year of daily checks; older entries are dropped first
export const MAX_POINTS = 400
export const MAX_EVENTS = 2000

export const emptyHistory = (): History => ({ schema: 1, points: [], events: [] })

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const levelSet = new Set<string>(LEVELS)
const isLevel = (value: unknown): value is Level => typeof value === 'string' && levelSet.has(value)

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  return clean ? clean.slice(0, max) : null
}

function time(value: unknown): string | null {
  const iso = text(value, 40)
  return iso && !Number.isNaN(Date.parse(iso)) ? iso : null
}

const count = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0)

function readPoint(raw: unknown): HistoryPoint | null {
  if (!isObject(raw)) return null
  const at = time(raw.at)
  if (!at || !isLevel(raw.level)) return null
  const counts = isObject(raw.counts) ? raw.counts : {}
  const problems = Array.isArray(raw.problems) ? raw.problems : []
  return {
    at,
    level: raw.level,
    title: text(raw.title, 200) ?? '',
    counts: Object.fromEntries(LEVELS.map(level => [level, count(counts[level])])) as Counts,
    accepted: count(raw.accepted),
    problems: problems
      .slice(0, 300)
      .filter(isObject)
      .flatMap(problem => {
        const id = text(problem.id, 300)
        const name = text(problem.name, 300)
        return id && name && isLevel(problem.level) ? [{ id, name, level: problem.level }] : []
      }),
    windows: text(raw.windows, 40)
  }
}

function readEvent(raw: unknown): HistoryEvent | null {
  if (!isObject(raw)) return null
  const at = time(raw.at)
  const kind = raw.kind as EventKind
  const name = text(raw.name, 300)
  const said = text(raw.text, 600)
  if (!at || !EVENT_KINDS.has(kind) || !name || !said) return null
  return {
    at,
    kind,
    id: text(raw.id, 300) ?? name,
    name,
    text: said,
    level: isLevel(raw.level) ? raw.level : null,
    ok: typeof raw.ok === 'boolean' ? raw.ok : null
  }
}

const byTime = (a: { at: string }, b: { at: string }) => Date.parse(a.at) - Date.parse(b.at)

// Checks a history read from disk or sent by the window; anything unexpected is dropped
export function readHistory(raw: unknown): History {
  if (!isObject(raw) || raw.schema !== 1) return emptyHistory()
  const points = (Array.isArray(raw.points) ? raw.points.slice(-MAX_POINTS) : [])
    .map(readPoint)
    .filter((point): point is HistoryPoint => point !== null)
    .toSorted(byTime)
  const events = (Array.isArray(raw.events) ? raw.events.slice(-MAX_EVENTS) : [])
    .map(readEvent)
    .filter((event): event is HistoryEvent => event !== null)
    .toSorted(byTime)
  return { schema: 1, points, events }
}

// Adds to the end and drops the oldest beyond the limits
export function appendHistory(history: History, points: HistoryPoint[], events: HistoryEvent[]): History {
  return {
    schema: 1,
    points: [...history.points, ...points].slice(-MAX_POINTS),
    events: [...history.events, ...events].slice(-MAX_EVENTS)
  }
}
