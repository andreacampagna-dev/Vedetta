import { describe, expect, it } from 'vitest'
import { appendHistory, emptyHistory, MAX_EVENTS, MAX_POINTS, readHistory, type HistoryPoint } from '../src/lib/history.ts'
import { assessAll } from '../src/lib/risk.ts'
import { dailyPoints, diffReports, eventsByDay, identity, itemLabel, makeEvent, pointOf } from '../src/lib/timeline.ts'
import type { Assessment, Report } from '../src/lib/types.ts'
import { DemoPc } from '../src/demo/demo-pc.ts'
import { DEMO_HISTORY } from '../src/demo/history.ts'
import { DEMO_INVENTORY } from '../src/demo/inventory.ts'
import { demoInputs } from './helpers.ts'

const report = (items: Assessment[], checkedAt = '2026-12-22T09:00:00.000Z'): Report => ({
  schema: 1,
  checkedAt,
  mode: 'demo',
  runtime: 'browser',
  items,
  wingetStatus: 'ok',
  kev: null,
  epssDate: null,
  problems: [],
  patches: null
})

const demo = () => assessAll(demoInputs())

describe('what changed between two checks', () => {
  it('starts the history with the first check', () => {
    const events = diffReports(null, report(demo()))
    expect(events).toEqual([expect.objectContaining({ kind: 'primo', text: 'Primo controllo con Vedetta: 23 programmi.' })])
  })

  it('tells an update and the problem it solved', () => {
    const pc = new DemoPc()
    const before = report(demo(), '2026-12-22T09:00:00.000Z')
    pc.upgrade('7zip.7zip')
    const after = report(assessAll(demoInputs({ programs: pc.inventory().programs, updates: pc.updates() })), '2026-12-22T09:10:00.000Z')
    const events = diffReports(before, after)
    expect(events.map(event => [event.kind, event.name])).toEqual([
      ['risolto', '7-Zip'],
      ['aggiornato', '7-Zip']
    ])
    expect(events[1].text).toBe('7-Zip passa dalla versione 23.01 alla 25.01.')
    expect(events[0].text).toMatch(/^7-Zip non è più a livello critico: /)
  })

  it('does not call a failed download a fix', () => {
    const before = report(demo())
    const failed = demoInputs()
    failed.nvd.set('a:7-zip:7-zip', 'error')
    const after = report(assessAll(failed), '2026-12-22T10:00:00.000Z')
    expect(after.items.find(item => item.name.startsWith('7-Zip'))?.level).toBe('na')
    expect(diffReports(before, after)).toEqual([])
  })

  it('notices programs installed, removed and a new Windows build', () => {
    const before = report(demo())
    const programs = [
      ...DEMO_INVENTORY.programs.filter(program => !program.name.startsWith('Spotify')),
      { name: 'Audacity 3.7.5', version: '3.7.5', publisher: 'Audacity Team', installDate: null, view: 'native' as const, key: 'audacity' }
    ]
    const os = { ...DEMO_INVENTORY.os, ubr: 10248 }
    const after = report(assessAll(demoInputs({ programs, os })), '2026-12-23T09:00:00.000Z')
    const events = diffReports(before, after)
    expect(events.map(event => [event.kind, event.name, event.text])).toEqual([
      ['windows', 'Windows', 'Windows passa alla build 26200.10248.'],
      ['risolto', 'Windows', 'Windows non è più a livello critico: ora è in regola.'],
      ['installato', 'Audacity', 'Installato Audacity 3.7.5.'],
      ['rimosso', 'Spotify', 'Spotify 1.2.79.427.g80eb4a07 non è più installato.']
    ])
  })

  it('names programs without the version written in their name', () => {
    const gimp = demo().find(item => item.name.startsWith('GIMP')) as Assessment
    expect(itemLabel(gimp)).toBe('GIMP')
    expect(identity(gimp)).toBe('gimp')
    expect(identity(demo()[0])).toBe('os')
  })
})

describe('the point of a check', () => {
  it('counts like the verdict, without the accepted risks', () => {
    const items = demo()
    const winrar = items.find(item => item.name.startsWith('WinRAR')) as Assessment
    const accepted = [{ key: winrar.key, name: winrar.name, version: winrar.version, until: '2027-01-31', note: '', at: '' }]
    const point = pointOf(report(items), accepted, '2026-12-22')
    expect(point.counts).toEqual({ critico: 3, alto: 4, medio: 1, basso: 2, ok: 8, na: 5 })
    expect(point.accepted).toBe(1)
    expect(point.title).toBe('Windows e 2 programmi vanno aggiornati subito.')
    expect(point.problems.map(problem => problem.id)).not.toContain('winrar')
    expect(point.windows).toBe('10.0.26200.9711')
  })
})

describe('the history file', () => {
  it('drops what does not fit and keeps the order of time', () => {
    const point = pointOf(report(demo()), [], '2026-12-22')
    const later = { ...point, at: '2026-12-23T09:00:00.000Z' }
    const history = readHistory({ schema: 1, points: [later, point, { ...point, level: 'grave' }], events: [{ kind: 'nuovo' }] })
    expect(history.points.map(p => p.at)).toEqual([point.at, later.at])
    expect(history.events).toEqual([])
    expect(readHistory({ schema: 2, points: [point] })).toEqual(emptyHistory())
  })

  it('keeps only the newest points and events', () => {
    const point = pointOf(report(demo()), [], '2026-12-22')
    const event = makeEvent(point.at, 'nuovo', 'os', 'Windows', 'Windows passa al livello critico.', 'critico')
    const many = appendHistory(emptyHistory(), Array(MAX_POINTS + 5).fill(point), Array(MAX_EVENTS + 5).fill(event))
    expect(many.points).toHaveLength(MAX_POINTS)
    expect(many.events).toHaveLength(MAX_EVENTS)
  })

  it('makes one bar per day and one block per day of events', () => {
    const base = pointOf(report(demo()), [], '2026-12-22')
    const points: HistoryPoint[] = [
      { ...base, at: '2026-12-20T08:00:00' },
      { ...base, at: '2026-12-20T18:00:00', title: 'later' },
      { ...base, at: '2026-12-21T08:00:00' }
    ]
    expect(dailyPoints(points).map(p => p.title)).toEqual(['later', base.title])
    const days = eventsByDay(DEMO_HISTORY.events)
    expect(days[0]).toMatchObject({ day: '2026-12-17' })
    expect(days.at(-1)?.events[0].kind).toBe('primo')
  })
})

describe('the invented history of the demo', () => {
  it('is a valid history file', () => {
    expect(readHistory(structuredClone(DEMO_HISTORY))).toEqual(DEMO_HISTORY)
  })

  it('ends where the demo PC is today', () => {
    const now = pointOf(report(demo()), [], '2026-12-22')
    const last = DEMO_HISTORY.points.at(-1) as HistoryPoint
    expect(last.counts).toEqual(now.counts)
    expect(last.title).toBe(now.title)
    expect(last.problems.map(p => p.id).toSorted()).toEqual(now.problems.map(p => p.id).toSorted())
    // Every past problem is a program of the demo PC
    const ids = new Set(demo().map(identity))
    for (const point of DEMO_HISTORY.points) for (const problem of point.problems) expect(ids, problem.id).toContain(problem.id)
  })
})
