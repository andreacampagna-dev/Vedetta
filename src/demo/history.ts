// The past checks of the demo PC, shown in the Storico section of the browser
// demo (and labeled as such there). Like the PC they are invented, but they
// follow the recorded data: Chrome turns critico on 12 November because
// CVE-2026-125350 entered the KEV catalog on the 10th and is fixed in
// 157.0.8103.50; Windows gets CVE-2026-145705 (CVSS 7.5) on 8 December and it
// becomes exploited on the 16th; Notepad++ 8.8.8 had CVE-2025-15556, fixed in 8.8.9.

import { findEntry } from '../lib/catalog.ts'
import type { Counts, History, HistoryEvent, HistoryPoint, HistoryProblem } from '../lib/history.ts'
import { normalizeName } from '../lib/risk.ts'
import { makeEvent, programLabel } from '../lib/timeline.ts'
import type { Level } from '../lib/types.ts'
import { DEMO_INVENTORY } from './inventory.ts'

const WINDOWS_BUILD = '10.0.26200.9711'

function who(start: string): { id: string; name: string } {
  if (start === 'Windows') return { id: 'os', name: 'Windows' }
  const program = DEMO_INVENTORY.programs.find(p => p.name.startsWith(start))
  if (!program) throw new Error(`The demo PC has no ${start}`)
  return { id: normalizeName(program.name), name: programLabel(program.name, program.version, findEntry(program.name)?.label ?? null) }
}

const problem = (start: string, level: Level): HistoryProblem => ({ ...who(start), level })

// Problems that stay the same for the whole period
const ALWAYS = [
  problem('7-Zip', 'critico'),
  problem('WinRAR', 'critico'),
  problem('Adobe Acrobat', 'critico'),
  problem('Python', 'alto'),
  problem('Node.js', 'alto'),
  problem('Microsoft Office', 'alto'),
  problem('VLC', 'alto'),
  problem('KeePass', 'medio')
]

function point(at: string, title: string, extra: HistoryProblem[], basso: number, ok: number, na: number): HistoryPoint {
  const problems = [...extra, ...ALWAYS]
  const counts: Counts = { critico: 0, alto: 0, medio: 0, basso, ok, na }
  for (const item of problems) counts[item.level]++
  const level = counts.critico ? 'critico' : counts.alto ? 'alto' : counts.medio ? 'medio' : 'basso'
  return { at, level, title, counts, accepted: 0, problems, windows: WINDOWS_BUILD }
}

function event(at: string, kind: HistoryEvent['kind'], start: string, text: string, level: Level | null = null, ok: boolean | null = null) {
  const { id, name } = who(start)
  return makeEvent(at, kind, id, name, text, level, ok)
}

const POINTS: HistoryPoint[] = [
  point('2026-10-19T08:12:00.000Z', '4 programmi vanno aggiornati subito.', [problem('Notepad++', 'critico')], 2, 8, 4),
  point('2026-10-27T17:31:00.000Z', '3 programmi vanno aggiornati subito.', [], 2, 9, 4),
  point('2026-11-03T09:05:00.000Z', '3 programmi vanno aggiornati subito.', [], 2, 9, 5),
  point('2026-11-12T19:10:00.000Z', '4 programmi vanno aggiornati subito.', [problem('Google Chrome', 'critico')], 2, 8, 5),
  point('2026-11-19T08:40:00.000Z', '3 programmi vanno aggiornati subito.', [], 2, 9, 5),
  point('2026-12-10T18:02:00.000Z', '3 programmi vanno aggiornati subito.', [problem('Windows', 'medio')], 2, 8, 5),
  point('2026-12-17T08:25:00.000Z', 'Windows e 3 programmi vanno aggiornati subito.', [problem('Windows', 'critico')], 2, 8, 5)
]

const EVENTS: HistoryEvent[] = [
  makeEvent('2026-10-19T08:12:00.000Z', 'primo', 'pc', 'Primo controllo', 'Primo controllo con Vedetta: 22 programmi.'),
  event('2026-10-27T17:28:00.000Z', 'winget', 'Notepad++', 'Notepad++ aggiornato con WinGet alla versione 8.8.9.', null, true),
  event('2026-10-27T17:31:00.000Z', 'risolto', 'Notepad++', 'Notepad++ non è più a livello critico: ora è in regola.', 'ok'),
  event('2026-10-27T17:31:00.000Z', 'aggiornato', 'Notepad++', 'Notepad++ passa dalla versione 8.8.8 alla 8.8.9.', 'ok'),
  event('2026-11-03T09:05:00.000Z', 'installato', 'GIMP', 'Installato GIMP 3.0.2.', 'na'),
  event(
    '2026-11-12T19:10:00.000Z',
    'nuovo',
    'Google Chrome',
    'Google Chrome passa al livello critico. Ha una vulnerabilità già sfruttata dagli attaccanti (CVE-2026-125350).',
    'critico'
  ),
  event('2026-11-19T08:40:00.000Z', 'risolto', 'Google Chrome', 'Google Chrome non è più a livello critico: ora è in regola.', 'ok'),
  event('2026-11-19T08:40:00.000Z', 'aggiornato', 'Google Chrome', 'Google Chrome passa dalla versione 153.0.8010.36 alla 157.0.8103.50.', 'ok'),
  event('2026-12-10T18:02:00.000Z', 'nuovo', 'Windows', 'Windows passa al livello medio. Ha una vulnerabilità grave (CVSS 7,5).', 'medio'),
  event(
    '2026-12-17T08:25:00.000Z',
    'livello',
    'Windows',
    'Windows passa da medio a critico. Mancano aggiornamenti: una vulnerabilità di Windows è già sfruttata dagli attaccanti (CVE-2026-145705).',
    'critico'
  )
]

export const DEMO_HISTORY: History = { schema: 1, points: POINTS, events: EVENTS }
