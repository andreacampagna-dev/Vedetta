import { describe, expect, it } from 'vitest'
import { evaluate, parseCpe, type EvalTarget } from '../src/lib/cpe.ts'
import { parseVersion } from '../src/lib/version.ts'
import { record } from './helpers.ts'

function target(products: string[], version: string, extra: Partial<EvalTarget> = {}): EvalTarget {
  return {
    products: products.map(text => {
      const [part, vendor, product] = text.split(':')
      return { part, vendor, product }
    }),
    version: parseVersion(version) ?? [],
    edition: null,
    hw: null,
    ...extra
  }
}

const check = (id: string, t: EvalTarget) => evaluate(record(id).configurations, t)
const win = (build: string, hw: EvalTarget['hw']) => target(['o:microsoft:windows_11_25h2'], build, { hw })

describe('parseCpe', () => {
  it('keeps escaped characters inside the names', () => {
    const cpe = parseCpe('cpe:2.3:a:notepad-plus-plus:notepad\\+\\+:*:*:*:*:*:*:*:*')
    expect(cpe?.vendor).toBe('notepad-plus-plus')
    expect(cpe?.product).toBe('notepad\\+\\+')
  })

  it('reads the edition and the hardware fields', () => {
    const cpe = parseCpe('cpe:2.3:o:microsoft:windows_11_25h2:*:*:*:*:*:*:arm64:*')
    expect(cpe?.part).toBe('o')
    expect(cpe?.targetHw).toBe('arm64')
    expect(parseCpe('cpe:2.3:a:mozilla:firefox:*:*:*:*:esr:*:*:*')?.swEdition).toBe('esr')
  })

  it('refuses strings that are not CPE 2.3', () => {
    expect(parseCpe('cpe:/a:mozilla:firefox')).toBeNull()
    expect(parseCpe('cpe:2.3:a:only:three')).toBeNull()
  })
})

describe('evaluate on real NVD records', () => {
  it('7-Zip: CVE-2025-0411 until 24.09', () => {
    const affected = check('CVE-2025-0411', target(['a:7-zip:7-zip'], '23.01'))
    expect(affected).toMatchObject({ affected: true, fixedIn: '24.09' })
    expect(check('CVE-2025-0411', target(['a:7-zip:7-zip'], '24.09')).affected).toBe(false)
  })

  it('WinRAR: the Windows platform node of an AND configuration is satisfied', () => {
    expect(check('CVE-2025-8088', target(['a:rarlab:winrar'], '7.11.0'))).toMatchObject({ affected: true, fixedIn: '7.13' })
    expect(check('CVE-2025-8088', target(['a:rarlab:winrar'], '7.13')).affected).toBe(false)
  })

  it('Edge: a record about Edge for Android does not apply to Windows', () => {
    expect(check('CVE-2024-38208', target(['a:microsoft:edge'], '120.0')).affected).toBe(false)
  })

  it('Edge: version "-" says nothing about the installed version', () => {
    expect(check('CVE-2016-7201', target(['a:microsoft:edge'], '44.19041'))).toMatchObject({ affected: false, unversioned: true })
  })

  it('Acrobat: continuous and classic tracks are told apart by the edition', () => {
    const acrobat = ['a:adobe:acrobat_reader_dc', 'a:adobe:acrobat_dc', 'a:adobe:acrobat', 'a:adobe:acrobat_reader']
    const continuous = { edition: { value: 'continuous', dashMatchesAll: true } }
    const classic = { edition: { value: 'classic', dashMatchesAll: true } }
    expect(check('CVE-2026-34621', target(acrobat, '26.001.21346', continuous))).toMatchObject({ affected: true, fixedIn: '26.001.21411' })
    expect(check('CVE-2026-34621', target(acrobat, '26.001.21411', continuous)).affected).toBe(false)
    expect(check('CVE-2026-34621', target(acrobat, '24.001.30300', classic))).toMatchObject({ affected: true, fixedIn: '24.001.30362' })
    // A continuous version number checked as classic does not fall in the classic range
    expect(check('CVE-2026-34621', target(acrobat, '26.001.21346', classic)).affected).toBe(false)
  })

  it('Firefox: ESR and regular releases have separate ranges', () => {
    const esr = { edition: { value: 'esr', dashMatchesAll: false } }
    const regular = { edition: { value: '-', dashMatchesAll: false } }
    expect(check('CVE-2024-9680', target(['a:mozilla:firefox'], '128.2.0', esr))).toMatchObject({ affected: true, fixedIn: '128.3.1' })
    expect(check('CVE-2024-9680', target(['a:mozilla:firefox'], '115.20.0', esr)).affected).toBe(false)
    expect(check('CVE-2024-9680', target(['a:mozilla:firefox'], '130.0', regular)).affected).toBe(true)
    expect(check('CVE-2024-9680', target(['a:mozilla:firefox'], '131.0.2', regular)).affected).toBe(false)
  })

  it('Windows: build and architecture both count', () => {
    expect(check('CVE-2026-145705', win('10.0.26200.9960', 'x64'))).toMatchObject({ affected: true, fixedIn: '10.0.26200.10185' })
    expect(check('CVE-2026-145705', win('10.0.26200.9960', 'arm64')).affected).toBe(true)
    expect(check('CVE-2026-145705', win('10.0.26200.10185', 'x64')).affected).toBe(false)
    expect(check('CVE-2026-145705', win('10.0.26200.9960', 'x86')).affected).toBe(false)
  })

  it('Windows: being a platform of a .NET record is not a vulnerability of Windows', () => {
    expect(check('CVE-2024-43483', target(['o:microsoft:windows_11_24h2'], '10.0.26100.1000')).affected).toBe(false)
  })

  it('Zoom: target_sw windows applies, the version decides', () => {
    expect(check('CVE-2024-24691', target(['a:zoom:zoom'], '5.16.0')).affected).toBe(true)
    expect(check('CVE-2024-24691', target(['a:zoom:zoom'], '6.6.11')).affected).toBe(false)
  })

  it('Python: pre-release criteria (3.13.0 alpha) are skipped', () => {
    expect(check('CVE-2024-6232', target(['a:python:python'], '3.8.10'))).toMatchObject({ affected: true, fixedIn: '3.8.20' })
    expect(check('CVE-2024-6232', target(['a:python:python'], '3.13.0')).affected).toBe(false)
  })

  it('Node.js: the lts edition does not hide the range when no edition rule is set', () => {
    expect(check('CVE-2024-22019', target(['a:nodejs:node.js'], '18.19.0')).affected).toBe(true)
    expect(check('CVE-2024-22019', target(['a:nodejs:node.js'], '18.19.1')).affected).toBe(false)
  })

  it('LibreOffice: the 24.8.0.0 entries are alpha and beta builds, the range starts at 24.8.0.1', () => {
    expect(check('CVE-2024-12425', target(['a:libreoffice:libreoffice'], '24.8.0.0')).affected).toBe(false)
    expect(check('CVE-2024-12425', target(['a:libreoffice:libreoffice'], '24.8.0.1')).affected).toBe(true)
    expect(check('CVE-2024-12425', target(['a:libreoffice:libreoffice'], '24.8.3.2')).affected).toBe(true)
    expect(check('CVE-2024-12425', target(['a:libreoffice:libreoffice'], '24.8.4')).affected).toBe(false)
  })

  it('TeamViewer: versionEndIncluding gives the last affected version', () => {
    expect(check('CVE-2019-18988', target(['a:teamviewer:teamviewer'], '14.7.1965'))).toMatchObject({
      affected: true,
      fixedIn: null,
      fixedAfter: '14.7.1965'
    })
  })

  it('OpenVPN: only the community edition criteria apply', () => {
    const community = { edition: { value: 'community', dashMatchesAll: true } }
    expect(check('CVE-2024-27903', target(['a:openvpn:openvpn'], '2.6.9', community)).affected).toBe(true)
    expect(check('CVE-2024-27903', target(['a:openvpn:openvpn'], '2.6.10', community)).affected).toBe(false)
  })

  it('a record of another product says nothing', () => {
    expect(check('CVE-2025-0411', target(['a:rarlab:winrar'], '1.0'))).toMatchObject({ affected: false, unversioned: false })
  })
})
