// The sections of the window, one per address: #panoramica, #programmi,
// #programmi/critico (the list filtered to a level), #windows, #storico,
// #impostazioni, #guida. Plain links move between them, so the browser's
// back button and the keyboard work as on any page.

import type { Level } from './types.ts'
import { LEVELS } from './types.ts'

export type Section = 'panoramica' | 'programmi' | 'windows' | 'storico' | 'impostazioni' | 'guida'

export const SECTION_TITLE: Record<Section, string> = {
  panoramica: 'Panoramica',
  programmi: 'Programmi',
  windows: 'Windows',
  storico: 'Storico',
  impostazioni: 'Impostazioni',
  guida: 'Come funziona'
}

const SECTIONS = new Set(Object.keys(SECTION_TITLE))

// What the list of programs can be filtered to
export type ListFilter = Level | 'accettati' | 'tutti'
const FILTERS = new Set<string>([...LEVELS, 'accettati', 'tutti'])

export function parseHash(hash: string): { section: Section; filter: ListFilter } {
  const [name, extra] = decodeURIComponent(hash.replace(/^#/, '')).split('/')
  const section = SECTIONS.has(name) ? (name as Section) : 'panoramica'
  const filter = section === 'programmi' && FILTERS.has(extra) ? (extra as ListFilter) : 'tutti'
  return { section, filter }
}

export const sectionHref = (section: Section, filter: ListFilter = 'tutti') =>
  section === 'programmi' && filter !== 'tutti' ? `#programmi/${filter}` : `#${section}`

export class Router {
  section = $state<Section>('panoramica')
  filter = $state<ListFilter>('tutti')
  // Counts the moves, so the window knows when to put the focus on the new title
  moves = $state(0)

  constructor() {
    this.read()
    window.addEventListener('hashchange', () => {
      this.read()
      this.moves++
    })
  }

  private read() {
    const { section, filter } = parseHash(location.hash)
    this.section = section
    this.filter = filter
  }

  // For the controls that change the filter without leaving the section
  setFilter(filter: ListFilter) {
    const href = sectionHref('programmi', filter)
    if (location.hash !== href) history.replaceState(null, '', href)
    this.filter = filter
  }
}
