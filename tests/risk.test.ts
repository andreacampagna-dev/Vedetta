import { describe, expect, it } from 'vitest'
import { affectingCves, assessAll, normalizeName, planCheck } from '../src/lib/risk.ts'
import { countLevels, groupItems, verdict } from '../src/lib/verdict.ts'
import type { Assessment, EpssScore } from '../src/lib/types.ts'
import { DEMO_INVENTORY } from '../src/demo/inventory.ts'
import { demoInputs } from './helpers.ts'
import { buildSnapshot } from '../scripts/demo-snapshot.ts'
import snapshot from '../src/demo/snapshot.json'

const byName = (items: Assessment[], start: string) => {
  const item = items.find(i => i.name.startsWith(start))
  if (!item) throw new Error(`missing ${start}`)
  return item
}

describe('the demo PC', () => {
  const items = assessAll(demoInputs())

  it('flags the versions with exploited vulnerabilities as critico', () => {
    expect(byName(items, 'Windows 11')).toMatchObject({ level: 'critico', fixedIn: '10.0.26200.10185' })
    expect(byName(items, 'Windows 11').update).toMatchObject({ via: 'windows-update' })
    expect(byName(items, '7-Zip').kevHits.map(h => h.id)).toEqual(['CVE-2025-0411'])
    expect(byName(items, 'WinRAR')).toMatchObject({ level: 'critico', fixedIn: '7.13' })
    expect(byName(items, 'WinRAR').kevHits[0].kev?.ransomware).toBe('Known')
    expect(byName(items, 'Adobe Acrobat').level).toBe('critico')
  })

  it('puts programs without security updates in alto', () => {
    expect(byName(items, 'Python')).toMatchObject({ level: 'alto', comparedVersion: '3.8.10' })
    expect(byName(items, 'Python').eol).toMatchObject({ isEol: true, eolFrom: '2024-10-07', latest: '3.8.20' })
    expect(byName(items, 'Node.js').eol?.eolFrom).toBe('2025-04-30')
    expect(byName(items, 'Microsoft Office')).toMatchObject({ level: 'alto', gaps: ['cves-not-comparable'] })
    expect(byName(items, 'VLC').reason).toContain('CVSS 9,8')
  })

  it('separates the milder cases', () => {
    expect(byName(items, 'KeePass').level).toBe('medio')
    expect(byName(items, 'PuTTY')).toMatchObject({ level: 'basso', reason: 'Ha una vulnerabilità nota non grave (CVSS 5,9).' })
  })

  it('does not call an unknown program low risk just because an update exists', () => {
    expect(byName(items, 'GIMP')).toMatchObject({
      level: 'na',
      reason: 'È disponibile la versione 3.0.4. Non è nel catalogo, quindi non conosco le sue vulnerabilità.',
      update: { version: '3.0.4', wingetId: 'GIMP.GIMP.3', via: 'winget' }
    })
  })

  it('says In regola only when the vulnerabilities were checked', () => {
    for (const name of ['Google Chrome', 'Microsoft Edge', 'Mozilla Firefox', 'Notepad++', 'Git', 'Zoom', 'LibreOffice']) {
      expect(byName(items, name).level, name).toBe('ok')
    }
    expect(byName(items, 'Spotify')).toMatchObject({ level: 'na', gaps: ['not-in-catalog'] })
  })

  it('links WinGet updates to the right programs', () => {
    expect(byName(items, '7-Zip').update).toEqual({ version: '25.01', wingetId: '7zip.7zip', via: 'winget' })
    expect(byName(items, 'Google Chrome').update).toBeNull()
  })

  it('writes a verdict that names Windows apart', () => {
    expect(verdict(items)).toEqual({
      level: 'critico',
      title: 'Windows e 3 programmi vanno aggiornati subito.',
      detail: 'Hanno vulnerabilità che gli attaccanti stanno già sfruttando.'
    })
    expect(countLevels(items)).toEqual({ critico: 4, alto: 4, medio: 1, basso: 2, ok: 8, na: 5 })
  })
})

describe('EPSS and accepted risks', () => {
  it('raises the level when EPSS is high', () => {
    const epss = new Map<string, EpssScore>([['CVE-2023-32784', { cve: 'CVE-2023-32784', epss: 0.23, percentile: 0.97, date: '2026-12-21' }]])
    const keepass = byName(assessAll(demoInputs({ epss })), 'KeePass')
    expect(keepass.level).toBe('alto')
    expect(keepass.reason).toBe('Ha una vulnerabilità con il 23% di probabilità di essere sfruttata nei prossimi 30 giorni (EPSS).')
  })

  it('moves accepted risks to their own group until they expire', () => {
    const items = assessAll(demoInputs())
    const winrar = byName(items, 'WinRAR')
    const accepted = [{ key: winrar.key, name: winrar.name, version: winrar.version, until: '2027-01-21', note: '', at: '2026-12-22' }]
    const groups = groupItems(items, accepted, '2026-12-22')
    expect(groups.at(-1)).toMatchObject({ level: 'accepted', items: [winrar] })
    expect(groups[0].items.map(i => i.name)).not.toContain(winrar.name)
    expect(groupItems(items, accepted, '2027-01-22').some(g => g.level === 'accepted')).toBe(false)
  })
})

describe('incomplete data', () => {
  it('does not call a program In regola when NVD did not answer', () => {
    const inputs = demoInputs()
    inputs.nvd.set('a:google:chrome', 'error')
    inputs.nvd.set('a:videolan:vlc_media_player', 'error')
    const items = assessAll(inputs)
    expect(byName(items, 'Google Chrome')).toMatchObject({ level: 'na', gaps: ['nvd-error'] })
    // An update waiting does not turn the unknown into a low risk
    expect(byName(items, 'VLC')).toMatchObject({
      level: 'na',
      reason: "Non sono riuscito a scaricare le sue vulnerabilità dall'NVD. È disponibile la versione 3.0.21."
    })
  })

  it('marks programs still being checked', () => {
    const inputs = demoInputs({ nvd: new Map() })
    const chrome = byName(assessAll(inputs), 'Google Chrome')
    expect(chrome).toMatchObject({ pending: true, level: 'na', reason: 'Controllo in corso.' })
  })

  it('without WinGet data, a program outside the catalog keeps the plain reason', () => {
    const gimp = byName(assessAll(demoInputs({ updates: null })), 'GIMP')
    expect(gimp).toMatchObject({ level: 'na', reason: 'Non è nel catalogo, quindi non cerco le sue vulnerabilità.' })
  })
})

describe('plan and helpers', () => {
  it('downloads Windows first and each product once', () => {
    const plan = planCheck(DEMO_INVENTORY.programs, DEMO_INVENTORY.os)
    expect(plan.targets[0]).toEqual({ part: 'o', vendor: 'microsoft', product: 'windows_11_25h2' })
    const keys = plan.targets.map(t => `${t.vendor}:${t.product}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(plan.eolProducts.toSorted()).toEqual(['nodejs', 'office', 'python', 'windows'])
  })

  it('asks EPSS only for the CVEs that affect the PC', () => {
    expect(affectingCves(assessAll(demoInputs())).toSorted()).toEqual([
      'CVE-2023-32784',
      'CVE-2023-47359',
      'CVE-2024-22019',
      'CVE-2024-31497',
      'CVE-2024-6232',
      'CVE-2025-0411',
      'CVE-2025-6218',
      'CVE-2025-8088',
      'CVE-2026-145705',
      'CVE-2026-34621'
    ])
  })

  it('normalizes names for WinGet', () => {
    expect(normalizeName('7-Zip 23.01 (x64)')).toBe('7 zip')
    expect(normalizeName('Microsoft Office Home and Business 2019 - it-it')).toBe('microsoft office home and business 2019')
  })

  it('keeps the demo snapshot in step with the fixtures', () => {
    expect(JSON.parse(JSON.stringify(buildSnapshot()))).toEqual(snapshot)
  })
})
