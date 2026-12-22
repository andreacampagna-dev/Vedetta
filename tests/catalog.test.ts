import { describe, expect, it } from 'vitest'
import { CATALOG, findEntry, programVersion, windowsInfo } from '../src/lib/catalog.ts'
import type { OsInfo, Program } from '../src/lib/types.ts'
import { rawRecord } from './helpers.ts'

const program = (name: string, version: string | null): Program => ({
  name,
  version,
  publisher: null,
  installDate: null,
  view: 'native',
  key: name
})

describe('findEntry', () => {
  it.each([
    ['7-Zip 23.01 (x64)', '7-zip'],
    ['WinRAR 7.11 (64-bit)', 'winrar'],
    ['Python 3.8.10 (64-bit)', 'python'],
    ['Mozilla Firefox (x64 it)', 'firefox'],
    ['Mozilla Firefox ESR (x64 it)', 'firefox-esr'],
    ['Mozilla Firefox 115.20.0 ESR (x64 en-US)', 'firefox-esr'],
    ['Adobe Acrobat (64-bit)', 'acrobat'],
    ['Adobe Acrobat Reader DC - Italiano', 'acrobat'],
    ['Microsoft Office Professional Plus 2019 - it-it', 'office'],
    ['Microsoft Office LTSC Professional Plus 2024 - it-it', 'office'],
    ['Zoom Workplace (64-bit)', 'zoom'],
    ['Zoom', 'zoom'],
    ['Git', 'git'],
    ['Git version 2.40.0', 'git'],
    ['Notepad++ (64-bit x64)', 'notepad-plus-plus'],
    ['Node.js', 'nodejs'],
    ['PuTTY release 0.80 (64-bit)', 'putty'],
    ['Microsoft Edge', 'edge']
  ])('%s is %s', (name, key) => {
    expect(findEntry(name)?.key).toBe(key)
  })

  it.each([
    'Python Launcher',
    'Python 3.8.10 Core Interpreter (64-bit)',
    'Microsoft Edge WebView2 Runtime',
    'Microsoft Office Click-to-Run Extensibility Component',
    'GitHub Desktop',
    'OpenVPN Connect',
    'FileZilla Server',
    'Spotify'
  ])('%s is not in the catalog', name => {
    expect(findEntry(name)).toBeNull()
  })
})

describe('programVersion', () => {
  it('takes the Python version from the name, not the internal build', () => {
    const entry = findEntry('Python 3.8.10 (64-bit)')
    expect(programVersion(entry, program('Python 3.8.10 (64-bit)', '3.8.10150.0'))).toEqual({ text: '3.8.10', parsed: [3, 8, 10] })
  })

  it('reads versions with text around them', () => {
    const entry = findEntry('AnyDesk')
    expect(programVersion(entry, program('AnyDesk', 'ad 9.6.4'))?.parsed).toEqual([9, 6, 4])
  })
})

describe('catalog', () => {
  it('names every product with a CVE that really mentions it', () => {
    for (const entry of CATALOG) {
      expect(entry.verifiedWith.length, entry.key).toBeGreaterThan(0)
      for (const target of entry.targets) {
        const needle = `cpe:2.3:${target.part}:${target.vendor}:${target.product}:`
        const found = entry.verifiedWith.some(id => JSON.stringify(rawRecord(id)).includes(JSON.stringify(needle).slice(1, -1)))
        expect(found, `${entry.key} ${needle}`).toBe(true)
      }
    }
  })
})

const os = (extra: Partial<OsInfo>): OsInfo => ({
  productName: 'Windows 10 Pro',
  displayVersion: '25H2',
  releaseId: '2009',
  currentBuild: '26200',
  ubr: 9960,
  editionId: 'Professional',
  installationType: 'Client',
  architecture: 'AMD64',
  ...extra
})

describe('windowsInfo', () => {
  it('recognizes Windows 11 even if the registry says Windows 10', () => {
    const win = windowsInfo(os({}))
    expect(win.name).toBe('Windows 11 Pro 25H2')
    expect(win.version).toBe('10.0.26200.9960')
    expect(win.target).toEqual({ part: 'o', vendor: 'microsoft', product: 'windows_11_25h2' })
    expect(win.hw).toBe('x64')
    expect(win.eolReleases).toEqual(['11 25H2 (W)', '11 25H2'])
  })

  it('puts Enterprise and Education in the (E) group', () => {
    expect(windowsInfo(os({ editionId: 'Enterprise' })).eolReleases[0]).toBe('11 25H2 (E)')
    expect(windowsInfo(os({ editionId: 'Education' })).eolReleases[0]).toBe('11 25H2 (E)')
    expect(windowsInfo(os({ editionId: 'ProfessionalEducation' })).eolReleases[0]).toBe('11 25H2 (W)')
  })

  it('does not guess the end of support of LTSC editions', () => {
    const win = windowsInfo(os({ productName: 'Windows 10 Enterprise LTSC 2021', currentBuild: '19044', editionId: 'EnterpriseS' }))
    expect(win.ltsc).toBe(true)
    expect(win.eolProduct).toBeNull()
    expect(win.target?.product).toBe('windows_10_21h2')
  })

  it('maps Windows Server by build', () => {
    const win = windowsInfo(os({ productName: 'Windows Server 2022 Standard', currentBuild: '20348', editionId: 'ServerStandard', installationType: 'Server' }))
    expect(win.target?.product).toBe('windows_server_2022')
    expect(win.eolProduct).toBe('windows-server')
    expect(win.name).toBe('Windows Server 2022 Standard')
  })

  it('leaves unknown builds without a target', () => {
    expect(windowsInfo(os({ currentBuild: '99999' })).target).toBeNull()
  })
})
