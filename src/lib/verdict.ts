// The sentence at the top: how the PC is doing, in words.

import { plural } from './format.ts'
import { compareUrgency } from './risk.ts'
import type { AcceptedRisk, Assessment, Level } from './types.ts'
import { LEVELS } from './types.ts'

export interface Verdict {
  level: Level
  title: string
  detail: string
}

export type Counts = Record<Level, number>

export function isAccepted(item: Assessment, accepted: AcceptedRisk[], today: string): AcceptedRisk | null {
  return accepted.find(risk => risk.key === item.key && risk.until >= today) ?? null
}

export function countLevels(items: Assessment[]): Counts {
  const counts: Counts = { critico: 0, alto: 0, medio: 0, basso: 0, ok: 0, na: 0 }
  for (const item of items) counts[item.level]++
  return counts
}

// "Windows e 2 programmi", "1 programma", "Windows"
function subject(items: Assessment[]): { text: string; many: boolean } {
  const os = items.some(item => item.kind === 'os')
  const programs = items.filter(item => item.kind === 'program').length
  const programsText = `${programs} ${plural(programs, 'programma', 'programmi')}`
  if (os && programs > 0) return { text: `Windows e ${programsText}`, many: true }
  if (os) return { text: 'Windows', many: false }
  return { text: programsText, many: programs !== 1 }
}

export function verdict(items: Assessment[]): Verdict {
  const of = (level: Level) => items.filter(item => item.level === level)

  const critical = of('critico')
  if (critical.length > 0) {
    const who = subject(critical)
    return {
      level: 'critico',
      title: who.many ? `${who.text} vanno aggiornati subito.` : `${who.text} va aggiornato subito.`,
      detail: who.many
        ? 'Hanno vulnerabilità che gli attaccanti stanno già sfruttando.'
        : 'Ha una vulnerabilità che gli attaccanti stanno già sfruttando.'
    }
  }

  const high = of('alto')
  if (high.length > 0) {
    const who = subject(high)
    return {
      level: 'alto',
      title: who.many ? `${who.text} vanno sistemati presto.` : `${who.text} va sistemato presto.`,
      detail: 'Non ricevono più aggiornamenti di sicurezza o hanno vulnerabilità gravi.'
    }
  }

  const medium = of('medio')
  if (medium.length > 0) {
    const who = subject(medium)
    return {
      level: 'medio',
      title: 'Niente di urgente.',
      detail: who.many
        ? `${who.text} hanno vulnerabilità note: aggiornali quando puoi.`
        : `${who.text} ha vulnerabilità note: aggiornalo quando puoi.`
    }
  }

  const low = of('basso')
  if (low.length > 0) {
    return {
      level: 'basso',
      title: 'Il PC è in buono stato.',
      detail:
        low.length === 1
          ? 'Resta solo una cosa minore da sistemare: una vulnerabilità non grave o un aggiornamento.'
          : `Restano ${low.length} cose minori da sistemare: vulnerabilità non gravi o aggiornamenti.`
    }
  }

  const ok = of('ok')
  if (ok.length > 0) {
    return { level: 'ok', title: 'Il PC è in regola.', detail: 'Nessun programma del catalogo ha vulnerabilità note.' }
  }

  return {
    level: 'na',
    title: 'Non ho potuto valutare nessun programma.',
    detail: 'Nessun programma installato è nel catalogo, oppure i dati non sono arrivati.'
  }
}

export interface Group {
  level: Level | 'accepted'
  items: Assessment[]
}

const collator = new Intl.Collator('it-IT', { sensitivity: 'base', numeric: true })

const windowsFirst = (a: Assessment, b: Assessment) => Number(b.kind === 'os') - Number(a.kind === 'os')
const byUrgency = (a: Assessment, b: Assessment) => windowsFirst(a, b) || compareUrgency(a, b) || collator.compare(a.name, b.name)

// The groups of the list: from the most urgent, Windows first in its group,
// then by urgency and name. Accepted risks go last, in their own group.
export function groupItems(items: Assessment[], accepted: AcceptedRisk[], today: string): Group[] {
  const open = items.filter(item => !isAccepted(item, accepted, today))
  const parked = items.filter(item => isAccepted(item, accepted, today))
  const groups: Group[] = LEVELS.map(level => ({ level, items: open.filter(item => item.level === level).toSorted(byUrgency) }))
  groups.push({ level: 'accepted', items: parked.toSorted(byUrgency) })
  return groups.filter(group => group.items.length > 0)
}

// The marks of the horizon: Windows first, then the programs in alphabetical order
export function horizonOrder(items: Assessment[]): Assessment[] {
  return items.toSorted((a, b) => windowsFirst(a, b) || collator.compare(a.name, b.name))
}

export function mostUrgent(items: Assessment[]): Assessment | null {
  const candidates = items.filter(item => ['critico', 'alto', 'medio'].includes(item.level))
  return candidates.toSorted(compareUrgency)[0] ?? null
}
