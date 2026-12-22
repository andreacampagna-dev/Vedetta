// The list of programs as a CSV file for Excel or LibreOffice, and the names
// of the saved files.

import { LEVEL_WORD } from './format.ts'
import type { AcceptedRisk, Report } from './types.ts'
import { isAccepted } from './verdict.ts'

// Excel in Italian splits columns on the semicolon
const SEPARATOR = ';'

// Program names come from the registry: one starting with = + - @ would be
// run as a formula by the spreadsheet (CSV injection), so it gets an apostrophe
function cell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[";\r\n]/.test(text) || text.includes(SEPARATOR) ? `"${text.replace(/"/g, '""')}"` : text
}

const HEADER = [
  'Nome',
  'Editore',
  'Versione installata',
  'Versione confrontata',
  'Livello',
  'Motivo',
  'Versione disponibile',
  'Aggiornabile con WinGet',
  'CVE già sfruttate',
  'Altre CVE',
  'Fine del supporto',
  'Rischio accettato fino al'
]

export function reportCsv(report: Report, accepted: AcceptedRisk[], day: string): string {
  const rows = report.items.map(item => {
    const risk = isAccepted(item, accepted, day)
    return [
      item.name,
      item.publisher,
      item.kind === 'os' ? item.comparedVersion : item.version,
      item.comparedVersion,
      LEVEL_WORD[item.level],
      item.reason,
      item.update?.version ?? null,
      item.update?.wingetId ? 'sì' : 'no',
      item.kevHits.map(hit => hit.id).join(' '),
      item.otherHits.map(hit => hit.id).join(' '),
      item.eol?.eolFrom ?? null,
      risk?.until ?? null
    ]
  })
  // The BOM tells Excel the file is UTF-8 (accents, "già"); CRLF as Windows expects
  return '\uFEFF' + [HEADER, ...rows].map(row => row.map(cell).join(SEPARATOR)).join('\r\n') + '\r\n'
}

// "Vedetta rapporto 2026-12-22.pdf": only letters, digits, spaces, dots and dashes
export const fileName = (what: 'rapporto' | 'programmi', day: string, extension: 'pdf' | 'csv') => `Vedetta ${what} ${day}.${extension}`
