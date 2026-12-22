// The programs Vedetta can check for vulnerabilities.
//
// Each entry maps the name a program writes in the Windows registry to the
// product name NVD uses in its records (CPE vendor:product). Every pair was
// checked on a real NVD record: verifiedWith lists those CVEs, so anyone can
// open them on nvd.nist.gov and see the same names.
//
// A program that is not here is shown as "Non valutabile": guessing a CPE
// from a name finds the wrong product too often.

import type { EditionRule } from './cpe.ts'
import type { NvdTarget, OsInfo, Program } from './types.ts'
import { parseVersion, type Version } from './version.ts'

export interface CatalogEntry {
  key: string
  label: string
  match: RegExp
  exclude?: RegExp
  targets: NvdTarget[]
  verifiedWith: string[]
  edition?: (name: string, version: Version) => EditionRule
  // Python writes an internal build number as DisplayVersion: the real version is in the name
  versionFromName?: RegExp
  eol?: { product: string; releases: (name: string, version: Version) => string[] }
  // Products whose NVD records cannot be compared with the installed version (for example
  // Office: NVD names it without versions). Only the end of support is checked.
  note?: string
}

const app = (vendor: string, product: string): NvdTarget => ({ part: 'a', vendor, product })

// Acrobat and Reader: the classic track has a third number from 30000 up (20.005.30574),
// the continuous track below (26.001.21346)
const adobeTrack = (_name: string, version: Version): EditionRule => ({
  value: (version[2] ?? 0) >= 30000 ? 'classic' : 'continuous',
  dashMatchesAll: true
})

export const CATALOG: readonly CatalogEntry[] = [
  {
    key: 'chrome',
    label: 'Google Chrome',
    match: /^Google Chrome( (Beta|Dev|Canary))?$/i,
    targets: [app('google', 'chrome')],
    verifiedWith: ['CVE-2026-125350', 'CVE-2026-87491']
  },
  {
    key: 'edge',
    label: 'Microsoft Edge',
    match: /^Microsoft Edge( (Beta|Dev|Canary))?$/i,
    targets: [app('microsoft', 'edge_chromium')],
    verifiedWith: ['CVE-2025-14174', 'CVE-2025-21342', 'CVE-2024-38218']
  },
  {
    key: 'firefox-esr',
    label: 'Mozilla Firefox ESR',
    match: /^Mozilla Firefox\b.*\bESR\b/i,
    targets: [app('mozilla', 'firefox')],
    edition: () => ({ value: 'esr', dashMatchesAll: false }),
    verifiedWith: ['CVE-2024-9680', 'CVE-2023-4863']
  },
  {
    key: 'firefox',
    label: 'Mozilla Firefox',
    match: /^Mozilla Firefox\b/i,
    targets: [app('mozilla', 'firefox')],
    edition: () => ({ value: '-', dashMatchesAll: false }),
    verifiedWith: ['CVE-2024-9680', 'CVE-2023-4863']
  },
  {
    key: 'thunderbird',
    label: 'Mozilla Thunderbird',
    match: /^Mozilla Thunderbird\b/i,
    targets: [app('mozilla', 'thunderbird')],
    verifiedWith: ['CVE-2024-9680']
  },
  {
    key: '7-zip',
    label: '7-Zip',
    match: /^7-Zip\b/i,
    targets: [app('7-zip', '7-zip')],
    verifiedWith: ['CVE-2025-0411']
  },
  {
    key: 'winrar',
    label: 'WinRAR',
    match: /^WinRAR\b/i,
    targets: [app('rarlab', 'winrar')],
    verifiedWith: ['CVE-2025-8088', 'CVE-2025-6218']
  },
  {
    key: 'notepad-plus-plus',
    label: 'Notepad++',
    match: /^Notepad\+\+/i,
    targets: [app('notepad-plus-plus', 'notepad\\+\\+')],
    verifiedWith: ['CVE-2025-15556']
  },
  {
    key: 'git',
    label: 'Git',
    match: /^Git( version \d[\d.]*)?$/i,
    targets: [app('git-scm', 'git')],
    verifiedWith: ['CVE-2025-48384']
  },
  {
    key: 'putty',
    label: 'PuTTY',
    match: /^PuTTY\b/i,
    targets: [app('putty', 'putty')],
    verifiedWith: ['CVE-2024-31497']
  },
  {
    key: 'winscp',
    label: 'WinSCP',
    match: /^WinSCP\b/i,
    targets: [app('winscp', 'winscp')],
    verifiedWith: ['CVE-2024-31497']
  },
  {
    key: 'filezilla',
    label: 'FileZilla',
    match: /^FileZilla\b/i,
    exclude: /Server/i,
    targets: [app('filezilla-project', 'filezilla_client')],
    verifiedWith: ['CVE-2024-31497']
  },
  {
    key: 'tortoisegit',
    label: 'TortoiseGit',
    match: /^TortoiseGit\b/i,
    targets: [app('tortoisegit', 'tortoisegit')],
    verifiedWith: ['CVE-2024-31497']
  },
  {
    key: 'tortoisesvn',
    label: 'TortoiseSVN',
    match: /^TortoiseSVN\b/i,
    targets: [app('tigris', 'tortoisesvn')],
    verifiedWith: ['CVE-2024-31497']
  },
  {
    key: 'keepass',
    label: 'KeePass',
    match: /^KeePass Password Safe\b/i,
    targets: [app('keepass', 'keepass')],
    verifiedWith: ['CVE-2023-32784']
  },
  {
    key: 'vlc',
    label: 'VLC media player',
    match: /^VLC media player\b/i,
    targets: [app('videolan', 'vlc_media_player')],
    verifiedWith: ['CVE-2023-47359', 'CVE-2022-41325']
  },
  {
    key: 'zoom',
    label: 'Zoom Workplace',
    match: /^Zoom( Workplace)?\s*(\(\s*(32|64)[- ]?bit\s*\))?$/i,
    // Newer records name the desktop app workplace_desktop, older ones zoom
    targets: [app('zoom', 'workplace_desktop'), app('zoom', 'zoom')],
    verifiedWith: ['CVE-2025-49457', 'CVE-2024-24691']
  },
  {
    key: 'vscode',
    label: 'Visual Studio Code',
    match: /^Microsoft Visual Studio Code\b/i,
    exclude: /Insiders/i,
    targets: [app('microsoft', 'visual_studio_code')],
    verifiedWith: ['CVE-2024-26165']
  },
  {
    key: 'libreoffice',
    label: 'LibreOffice',
    match: /^LibreOffice\b/i,
    exclude: /(Help|Language) ?Pack/i,
    targets: [app('libreoffice', 'libreoffice')],
    verifiedWith: ['CVE-2024-12425']
  },
  {
    key: 'openvpn',
    label: 'OpenVPN',
    match: /^OpenVPN\b/i,
    exclude: /Connect|Access Server|TAP/i,
    targets: [app('openvpn', 'openvpn')],
    edition: () => ({ value: 'community', dashMatchesAll: true }),
    verifiedWith: ['CVE-2024-27903']
  },
  {
    key: 'python',
    label: 'Python',
    match: /^Python \d+\.\d+\.\d+\b/i,
    exclude: /Launcher|Core Interpreter|Standard Library|pip Bootstrap|Test Suite|Documentation|Tcl\/Tk|Executables|Development Libraries|Add to Path|Utility Scripts|Debug Symbols|Freethreaded/i,
    versionFromName: /^Python (\d+\.\d+\.\d+)/i,
    targets: [app('python', 'python')],
    eol: { product: 'python', releases: (_name, v) => [`${v[0]}.${v[1] ?? 0}`] },
    verifiedWith: ['CVE-2024-6232']
  },
  {
    key: 'nodejs',
    label: 'Node.js',
    match: /^Node\.js$/i,
    targets: [app('nodejs', 'node.js')],
    eol: { product: 'nodejs', releases: (_name, v) => [`${v[0]}`] },
    verifiedWith: ['CVE-2024-22019']
  },
  {
    key: 'anydesk',
    label: 'AnyDesk',
    match: /^AnyDesk\b/i,
    targets: [app('anydesk', 'anydesk')],
    verifiedWith: ['CVE-2024-12754']
  },
  {
    key: 'teamviewer',
    label: 'TeamViewer',
    match: /^TeamViewer\b/i,
    exclude: /Meeting|Add-In|Outlook|Printer/i,
    targets: [app('teamviewer', 'teamviewer')],
    verifiedWith: ['CVE-2019-18988']
  },
  {
    key: 'wireshark',
    label: 'Wireshark',
    match: /^Wireshark\b/i,
    targets: [app('wireshark', 'wireshark')],
    verifiedWith: ['CVE-2024-0208']
  },
  {
    // Since 2023 Reader and Acrobat share one installer ("Adobe Acrobat (64-bit)"),
    // so the four NVD names of the family are checked together
    key: 'acrobat',
    label: 'Adobe Acrobat e Reader',
    match: /^Adobe (Acrobat|Reader)\b/i,
    exclude: /Customization|Distiller|Update|Refresh/i,
    targets: [
      app('adobe', 'acrobat_reader_dc'),
      app('adobe', 'acrobat_dc'),
      app('adobe', 'acrobat'),
      app('adobe', 'acrobat_reader')
    ],
    edition: adobeTrack,
    verifiedWith: ['CVE-2026-34621', 'CVE-2020-9715', 'CVE-2009-3459']
  },
  {
    key: 'anyconnect',
    label: 'Cisco AnyConnect',
    match: /^Cisco AnyConnect Secure Mobility Client\b/i,
    targets: [app('cisco', 'anyconnect_secure_mobility_client')],
    verifiedWith: ['CVE-2020-3433']
  },
  {
    key: 'virtualbox',
    label: 'Oracle VirtualBox',
    match: /^Oracle (VM )?VirtualBox\b/i,
    targets: [app('oracle', 'vm_virtualbox')],
    verifiedWith: ['CVE-2024-21106']
  },
  {
    key: 'vmware-workstation',
    label: 'VMware Workstation',
    match: /^VMware Workstation\b/i,
    targets: [app('vmware', 'workstation')],
    verifiedWith: ['CVE-2025-22224']
  },
  {
    key: 'foxit-reader',
    label: 'Foxit PDF Reader',
    match: /^Foxit (PDF )?Reader\b/i,
    targets: [app('foxit', 'pdf_reader')],
    verifiedWith: ['CVE-2024-25648']
  },
  {
    key: 'foxit-editor',
    label: 'Foxit PDF Editor',
    match: /^Foxit PDF Editor\b/i,
    targets: [app('foxit', 'pdf_editor')],
    verifiedWith: ['CVE-2024-25648']
  },
  {
    key: 'greenshot',
    label: 'Greenshot',
    match: /^Greenshot\b/i,
    targets: [app('getgreenshot', 'greenshot')],
    verifiedWith: ['CVE-2023-34634']
  },
  {
    key: 'office',
    label: 'Microsoft Office',
    match: /^Microsoft Office\b.*\b(2013|2016|2019|2021|2024)\b/i,
    exclude: /Click-to-Run|Language|Proofing|Shared|Viewer|Runtime|Interop|Visio|Project|Web Components|Compatibility|Access database engine/i,
    targets: [],
    eol: { product: 'office', releases: officeReleases },
    verifiedWith: ['CVE-2026-124194'],
    note: 'NVD registra le vulnerabilità di Office senza le versioni interessate, quindi non si possono confrontare con quella installata.'
  }
]

function officeReleases(name: string): string[] {
  const year = /\b(2013|2016|2019|2021|2024)\b/.exec(name)?.[1]
  if (!year) return []
  if (year === '2024' && /LTSC/i.test(name)) return ['2024 LTSC']
  if (year === '2013') return ['2013 SP1', '2013']
  return [year]
}

export function findEntry(name: string): CatalogEntry | null {
  const clean = name.trim().replace(/\s+/g, ' ')
  return CATALOG.find(entry => entry.match.test(clean) && !entry.exclude?.test(clean)) ?? null
}

// The version used for the comparison, as text and as numbers
export function programVersion(entry: CatalogEntry | null, program: Program): { text: string; parsed: Version } | null {
  if (entry?.versionFromName) {
    const fromName = entry.versionFromName.exec(program.name)?.[1]
    const parsed = parseVersion(fromName)
    if (fromName && parsed) return { text: fromName, parsed }
  }
  const parsed = parseVersion(program.version)
  if (program.version && parsed) return { text: program.version, parsed }
  return null
}

export function targetKey(target: NvdTarget): string {
  return `${target.part}:${target.vendor}:${target.product}`
}

// The name to show while a product is downloaded: "Node.js", not "node.js"
export function targetLabel(key: string): string {
  if (key.startsWith('o:')) return 'Windows'
  const entry = CATALOG.find(e => e.targets.some(t => targetKey(t) === key))
  return entry?.label ?? (key.split(':')[2] ?? key).replace(/\\/g, '').replace(/_/g, ' ')
}

// ---- Windows itself ----

interface Release {
  product: string
  release: string
}

// Builds checked on CVE-2026-145705 (all of them) and CVE-2024-43483 (21H2, 22H2, 23H2 of Windows 11, Server 2022 23H2)
const CLIENT_BUILDS: Record<number, Release> = {
  28000: { product: 'windows_11_26h1', release: '26H1' },
  26300: { product: 'windows_11_26h2', release: '26H2' },
  26200: { product: 'windows_11_25h2', release: '25H2' },
  26100: { product: 'windows_11_24h2', release: '24H2' },
  22631: { product: 'windows_11_23h2', release: '23H2' },
  22621: { product: 'windows_11_22h2', release: '22H2' },
  22000: { product: 'windows_11_21h2', release: '21H2' },
  19045: { product: 'windows_10_22h2', release: '22H2' },
  19044: { product: 'windows_10_21h2', release: '21H2' },
  17763: { product: 'windows_10_1809', release: '1809' },
  14393: { product: 'windows_10_1607', release: '1607' }
}

const SERVER_BUILDS: Record<number, Release> = {
  26100: { product: 'windows_server_2025', release: '2025' },
  25398: { product: 'windows_server_2022_23h2', release: '23H2' },
  20348: { product: 'windows_server_2022', release: '2022' },
  17763: { product: 'windows_server_2019', release: '2019' },
  14393: { product: 'windows_server_2016', release: '2016' }
}

export interface WindowsInfo {
  name: string
  release: string | null
  build: string | null
  version: string | null
  parsed: Version | null
  target: NvdTarget | null
  hw: 'x64' | 'x86' | 'arm64' | null
  eolProduct: 'windows' | 'windows-server' | null
  eolReleases: string[]
  ltsc: boolean
}

export function windowsInfo(os: OsInfo): WindowsInfo {
  const build = Number.parseInt(os.currentBuild ?? '', 10)
  const server = /^Server/i.test(os.installationType ?? '')
  const edition = os.editionId ?? ''
  const ltsc = /^(Enterprise|IoTEnterprise)S/i.test(edition)
  const hw = ({ AMD64: 'x64', ARM64: 'arm64', X86: 'x86' } as const)[(os.architecture ?? '').toUpperCase() as 'AMD64'] ?? null

  // ProductName still says "Windows 10" on Windows 11: the build tells them apart
  let name = os.productName?.trim() || 'Windows'
  if (!server && build >= 22000) name = name.replace(/^Windows 10/i, 'Windows 11')

  const known = Number.isFinite(build) ? (server ? SERVER_BUILDS : CLIENT_BUILDS)[build] : undefined
  const release = known?.release ?? os.displayVersion ?? os.releaseId ?? null
  const ubr = os.ubr ?? 0
  const version = Number.isFinite(build) ? `10.0.${build}.${ubr}` : null

  let eolProduct: WindowsInfo['eolProduct'] = null
  let eolReleases: string[] = []
  if (server && known) {
    eolProduct = 'windows-server'
    eolReleases = [known.release]
  } else if (!server && known && !ltsc) {
    const major = build >= 22000 ? '11' : '10'
    // (E): Enterprise, Education, IoT Enterprise; (W): Home, Pro and the other editions
    const group = /^(Enterprise|Education|IoTEnterprise)/i.test(edition) ? 'E' : 'W'
    eolProduct = 'windows'
    eolReleases = [`${major} ${known.release} (${group})`, `${major} ${known.release}`]
  }

  return {
    name: release && !server ? `${name} ${release}` : name,
    release,
    build: Number.isFinite(build) ? `${build}.${ubr}` : null,
    version,
    parsed: version ? parseVersion(version) : null,
    target: known ? { part: 'o', vendor: 'microsoft', product: known.product } : null,
    hw,
    eolProduct,
    eolReleases,
    ltsc
  }
}
