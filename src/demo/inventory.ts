// The PC of the demo. Invented: it is not the computer the app runs on.
// Names and versions follow what these programs really write in the
// registry, so the matching works as on a real PC.

import type { Inventory, Program, UpdatesResult } from '../lib/types.ts'

const p = (name: string, version: string | null, publisher: string | null, view: Program['view'] = 'native'): Program => ({
  name,
  version,
  publisher,
  installDate: null,
  view,
  key: name.replace(/\W+/g, '-').toLowerCase()
})

export const DEMO_INVENTORY: Inventory = {
  schema: 1,
  collectedAt: '2026-12-22T09:00:00.000Z',
  os: {
    productName: 'Windows 10 Pro',
    displayVersion: '25H2',
    releaseId: '2009',
    currentBuild: '26200',
    ubr: 9711,
    editionId: 'Professional',
    installationType: 'Client',
    architecture: 'AMD64'
  },
  programs: [
    p('7-Zip 23.01 (x64)', '23.01', 'Igor Pavlov'),
    p('WinRAR 7.11 (64-bit)', '7.11.0', 'win.rar GmbH'),
    p('Adobe Acrobat Reader (64-bit)', '26.001.21346', 'Adobe'),
    p('Python 3.8.10 (64-bit)', '3.8.10150.0', 'Python Software Foundation', 'user'),
    p('Node.js', '18.19.0', 'Node.js Foundation'),
    p('Microsoft Office Home and Business 2019 - it-it', '16.0.10417.20030', 'Microsoft Corporation'),
    p('VLC media player', '3.0.18', 'VideoLAN'),
    p('KeePass Password Safe 2.53', '2.53', 'Dominik Reichl', 'wow64'),
    p('PuTTY release 0.80 (64-bit)', '0.80.0.0', 'Simon Tatham'),
    p('WinSCP 6.3.2', '6.3.2', 'Martin Prikryl', 'user'),
    p('Google Chrome', '157.0.8103.50', 'Google LLC'),
    p('Microsoft Edge', '143.0.3650.96', 'Microsoft Corporation', 'wow64'),
    p('Mozilla Firefox (x64 it)', '146.0.1', 'Mozilla'),
    p('Notepad++ (64-bit x64)', '8.8.9', 'Notepad++ Team'),
    p('Git', '2.52.0', 'The Git Development Community'),
    p('Zoom Workplace (64-bit)', '6.6.11 (23272)', 'Zoom Communications, Inc.'),
    p('LibreOffice 25.8.3.2', '25.8.3.2', 'The Document Foundation'),
    p('Microsoft Visual Studio Code', '1.107.0', 'Microsoft Corporation'),
    p('GIMP 3.0.2', '3.0.2', 'The GIMP Team'),
    p('Spotify', '1.2.79.427.g80eb4a07', 'Spotify AB', 'user'),
    p('Microsoft Visual C++ 2015-2022 Redistributable (x64) - 14.44.35211', '14.44.35211.0', 'Microsoft Corporation'),
    p('NVIDIA Graphics Driver 581.57', '581.57', 'NVIDIA Corporation'),
    p('Microsoft Teams', '25335.205.4044.5480', 'Microsoft Corporation', 'user')
  ]
}

export const DEMO_UPDATES: UpdatesResult = {
  status: 'ok',
  packages: [
    { name: '7-Zip 23.01 (x64)', id: '7zip.7zip', installedVersion: '23.01', availableVersions: ['25.01', '24.09', '23.01'], isUpdateAvailable: true, source: 'winget' },
    { name: 'WinRAR 7.11 (64-bit)', id: 'RARLab.WinRAR', installedVersion: '7.11.0', availableVersions: ['7.13.0', '7.12.0', '7.11.0'], isUpdateAvailable: true, source: 'winget' },
    { name: 'Adobe Acrobat Reader (64-bit)', id: 'Adobe.Acrobat.Reader.64-bit', installedVersion: '26.001.21346', availableVersions: ['26.001.21411', '26.001.21346'], isUpdateAvailable: true, source: 'winget' },
    { name: 'VLC media player', id: 'VideoLAN.VLC', installedVersion: '3.0.18', availableVersions: ['3.0.21', '3.0.20', '3.0.18'], isUpdateAvailable: true, source: 'winget' },
    { name: 'PuTTY release 0.80 (64-bit)', id: 'PuTTY.PuTTY', installedVersion: '0.80.0.0', availableVersions: ['0.83.0.0', '0.81.0.0', '0.80.0.0'], isUpdateAvailable: true, source: 'winget' },
    { name: 'Google Chrome', id: 'Google.Chrome', installedVersion: '157.0.8103.50', availableVersions: ['157.0.8103.50'], isUpdateAvailable: false, source: 'winget' },
    { name: 'Mozilla Firefox (x64 it)', id: 'Mozilla.Firefox.it', installedVersion: '146.0.1', availableVersions: ['146.0.1'], isUpdateAvailable: false, source: 'winget' },
    { name: 'Notepad++ (64-bit x64)', id: 'Notepad++.Notepad++', installedVersion: '8.8.9', availableVersions: ['8.8.9'], isUpdateAvailable: false, source: 'winget' },
    { name: 'Git', id: 'Git.Git', installedVersion: '2.52.0', availableVersions: ['2.52.0'], isUpdateAvailable: false, source: 'winget' },
    { name: 'GIMP 3.0.2', id: 'GIMP.GIMP.3', installedVersion: '3.0.2', availableVersions: ['3.0.4', '3.0.2'], isUpdateAvailable: true, source: 'winget' },
    { name: 'Spotify', id: 'Spotify.Spotify', installedVersion: '1.2.79.427.g80eb4a07', availableVersions: ['1.2.79.427.g80eb4a07'], isUpdateAvailable: false, source: 'winget' }
  ]
}
