// Words and dates in Italian, in one place.

const LONG_DATE = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const DAY_MONTH = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' })
const TIME = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })

// "2024-10-07" (a date without time, as the feeds write it) -> "7 ottobre 2024"
export function longDate(isoDay: string | null | undefined): string {
  if (!isoDay) return ''
  const date = new Date(`${isoDay.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? isoDay : LONG_DATE.format(date)
}

const LOCAL_LONG = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const LOCAL_SHORT = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })

// A moment (ISO with time, shown in local time) or a day without time
export function dayText(value: string | null | undefined): string {
  if (!value) return 'data non indicata'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return longDate(value)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : LOCAL_LONG.format(date)
}

// "22 dicembre 2026 alle 10:42"
export function dateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : `${LOCAL_LONG.format(date)} alle ${TIME.format(date)}`
}

// "14 ott", for the axis of the history chart
export function shortDay(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value)
  return Number.isNaN(date.getTime()) ? value : LOCAL_SHORT.format(date)
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

// "oggi alle 10:42", "ieri alle 18:40", "15 dicembre alle 9:10"
export function whenChecked(iso: string, now = new Date()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const time = TIME.format(date)
  if (sameDay(date, now)) return `oggi alle ${time}`
  if (sameDay(date, yesterday)) return `ieri alle ${time}`
  const day = date.getFullYear() === now.getFullYear() ? DAY_MONTH.format(date) : LONG_DATE.format(date)
  return `${day} alle ${time}`
}

export function daysBetween(fromIso: string, to = new Date()): number {
  const from = new Date(fromIso)
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000)
}

export function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many
}

const pad = (n: number) => String(n).padStart(2, '0')

// Today as YYYY-MM-DD in local time
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() + days)
  return today(date)
}

// 0.0712 -> "7,1%"; very small values keep two digits after the comma
export function percent(value: number): string {
  const pct = value * 100
  const digits = pct < 1 ? 2 : 1
  return `${pct.toLocaleString('it-IT', { maximumFractionDigits: digits, minimumFractionDigits: 0 })}%`
}

export function score(value: number): string {
  return value.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

const SEVERITY: Record<string, string> = {
  CRITICAL: 'critica',
  HIGH: 'alta',
  MEDIUM: 'media',
  LOW: 'bassa',
  NONE: 'nessuna'
}

export function severityWord(severity: string): string {
  return SEVERITY[severity] ?? severity.toLowerCase()
}

export const LEVEL_WORD = {
  critico: 'Critico',
  alto: 'Alto',
  medio: 'Medio',
  basso: 'Basso',
  ok: 'In regola',
  na: 'Non valutabile'
} as const

// For counts: "1 critico", "4 critici"
export const LEVEL_COUNT = {
  critico: ['critico', 'critici'],
  alto: ['alto', 'alti'],
  medio: ['medio', 'medi'],
  basso: ['basso', 'bassi'],
  ok: ['in regola', 'in regola'],
  na: ['non valutabile', 'non valutabili']
} as const

// Splits a sentence so CVE identifiers can be kept on one line
export function withIds(text: string): { text: string; id: boolean }[] {
  return text
    .split(/(CVE-\d{4}-\d{4,})/)
    .filter(Boolean)
    .map(part => ({ text: part, id: /^CVE-\d{4}-\d{4,}$/.test(part) }))
}

export const LEVEL_HINT = {
  critico: 'vulnerabilità già sfruttate dagli attaccanti',
  alto: 'senza aggiornamenti di sicurezza o con vulnerabilità gravi',
  medio: 'vulnerabilità note da sistemare',
  basso: 'aggiornamenti disponibili o vulnerabilità lievi',
  ok: 'nessun problema noto',
  na: 'fuori dal catalogo o senza dati'
} as const
