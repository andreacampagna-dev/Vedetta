// The requests the window can make to the Electron side, with a stand-in
// for Electron: only the app's own page is answered, and every argument
// is checked before anything runs.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const folder = mkdtempSync(join(tmpdir(), 'vedetta-main-'))
const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
const opened: string[] = []
// Stands for any Electron object the code only passes around (window, menu, session)
const anything: unknown = new Proxy(function stand() {}, {
  get: (_target, key) => (key === 'then' ? undefined : anything),
  apply: () => anything,
  construct: () => anything as object
})

vi.mock('electron', () => ({
  app: {
    requestSingleInstanceLock: () => true,
    quit: () => {},
    on: () => {},
    whenReady: () => Promise.resolve(),
    // userData and documents both point to the test folder
    getPath: () => folder,
    isPackaged: false,
    getAppPath: () => process.cwd(),
    getVersion: () => '1.0.0'
  },
  protocol: { registerSchemesAsPrivileged: () => {}, handle: () => {} },
  ipcMain: { handle: (name: string, handler: (...args: unknown[]) => Promise<unknown>) => (handlers[name] = handler) },
  BrowserWindow: anything,
  Menu: anything,
  session: anything,
  net: anything,
  nativeTheme: {},
  shell: { openExternal: async (url: string) => void opened.push(url) },
  // The user closes the save window without choosing
  dialog: { showSaveDialog: async () => ({ canceled: true, filePath: '' }) },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (text: string) => Buffer.from(`sealed:${Buffer.from(text).toString('hex')}`),
    decryptString: (data: Buffer) => Buffer.from(data.toString().slice(7), 'hex').toString()
  }
}))

const page = { senderFrame: { url: 'app://vedetta/index.html' }, sender: { isDestroyed: () => false, send: () => {} } }
const call = (channel: string, ...args: unknown[]) => handlers[`vedetta:${channel}`](page, ...args)

beforeAll(async () => {
  // The invented PC on every system, Windows included
  process.env.VEDETTA_DEMO = '1'
  await import('../electron/main.ts')
  await new Promise(resolve => setTimeout(resolve, 50))
})

afterAll(() => rmSync(folder, { recursive: true, force: true }))

describe('requests from the window', () => {
  it('answers only the app page', async () => {
    expect(Object.keys(handlers)).toHaveLength(21)
    const foreign = await handlers['vedetta:platform']({ senderFrame: { url: 'https://example.com/' } })
    expect(foreign).toEqual({ ok: false, message: 'Richiesta non permessa.', details: null })
    expect(await call('platform')).toEqual({ ok: true, value: { mode: 'demo', runtime: 'electron', appVersion: '1.0.0' } })
  })

  it('refuses WinGet ids and products that are not valid', async () => {
    expect(await call('upgrade', '7zip.7zip & calc')).toMatchObject({ ok: false, message: 'Identificativo WinGet non valido.' })
    expect(await call('nvd', { part: 'a', vendor: '../../x', product: 'y' })).toMatchObject({ ok: false, message: 'Prodotto non valido.' })
    expect(await call('eol', 'not-a-product')).toMatchObject({ ok: false, message: 'Prodotto non valido.' })
  })

  it('opens only the allowed sites', async () => {
    expect(await call('open-external', 'https://example.com/')).toEqual({ ok: true, value: false })
    expect(await call('open-external', 'https://github.com/someone/else')).toEqual({ ok: true, value: false })
    expect(await call('open-external', 'https://github.com/andreacampagna-dev/Vedetta-copy')).toEqual({ ok: true, value: false })
    expect(await call('open-external', 'https://nvd.nist.gov/vuln/detail/CVE-2025-0411')).toEqual({ ok: true, value: true })
    expect(await call('open-external', 'https://github.com/andreacampagna-dev/Vedetta')).toEqual({ ok: true, value: true })
    expect(await call('open-external', 'https://github.com/andreacampagna-dev/Vedetta/releases')).toEqual({ ok: true, value: true })
    expect(await call('open-external', 'https://support.microsoft.com/help/5135566')).toEqual({ ok: true, value: true })
    expect(await call('open-external', 'http://support.microsoft.com/help/5135566')).toEqual({ ok: true, value: false })
    expect(opened).toEqual([
      'https://nvd.nist.gov/vuln/detail/CVE-2025-0411',
      'https://github.com/andreacampagna-dev/Vedetta',
      'https://github.com/andreacampagna-dev/Vedetta/releases',
      'https://support.microsoft.com/help/5135566'
    ])
  })

  it('stores the NVD key encrypted and never returns it', async () => {
    expect(await call('set-nvd-key', 'too short')).toMatchObject({ ok: false })
    const saved = (await call('set-nvd-key', '00000000-0000-4000-8000-0000000000ab')) as { value: Record<string, unknown> }
    expect(saved.value).toEqual({ theme: 'system', accepted: [], hasNvdKey: true, canStoreSecrets: true, autoCheck: false })
    expect(readFileSync(join(folder, 'settings.json'), 'utf8')).not.toContain('0000000000ab')
  })

  it('keeps only valid settings and reports', async () => {
    expect(((await call('set-settings', { theme: 'neon' })) as { value: { theme: string } }).value.theme).toBe('system')
    expect(((await call('set-settings', { theme: 'dark' })) as { value: { theme: string } }).value.theme).toBe('dark')
    const accepted = [{ key: 'p:winrar', name: 'WinRAR', version: '7.11', until: 'tomorrow', note: '', at: '' }]
    expect(((await call('set-settings', { accepted })) as { value: { accepted: unknown[] } }).value.accepted).toEqual([])
    expect(await call('save-report', { schema: 2, items: [] })).toMatchObject({ ok: false, message: 'Rapporto non valido.' })
    expect(((await call('set-settings', { autoCheck: 'yes' })) as { value: { autoCheck: boolean } }).value.autoCheck).toBe(false)
    expect(((await call('set-settings', { autoCheck: true })) as { value: { autoCheck: boolean } }).value.autoCheck).toBe(true)
  })

  it('keeps the history checked and within its limits', async () => {
    expect(await call('load-history')).toEqual({ ok: true, value: { schema: 1, points: [], events: [] } })
    const point = {
      at: '2026-12-22T09:00:00.000Z',
      level: 'critico',
      title: 'Windows va aggiornato subito.',
      counts: { critico: 1, alto: 0, medio: 0, basso: 0, ok: 3, na: 'many' },
      accepted: 0,
      problems: [{ id: 'os', name: 'Windows', level: 'critico' }, { id: 'x', name: 'X', level: 'wrong' }],
      windows: '10.0.26200.9711',
      extra: 'dropped'
    }
    const event = { at: '2026-12-22T09:00:00.000Z', kind: 'nuovo', id: 'os', name: 'Windows', text: 'Windows passa al livello critico.', level: 'critico', ok: null }
    const bad = { ...event, kind: 'deleted-everything' }
    expect(await call('save-history', { schema: 1, points: [point, { at: 'never' }], events: [event, bad] })).toEqual({ ok: true, value: undefined })
    const history = (await call('load-history')) as { value: { points: Record<string, unknown>[]; events: unknown[] } }
    expect(history.value.points).toHaveLength(1)
    expect(history.value.points[0]).not.toHaveProperty('extra')
    expect(history.value.points[0].counts).toMatchObject({ critico: 1, na: 0 })
    expect(history.value.points[0].problems).toEqual([{ id: 'os', name: 'Windows', level: 'critico' }])
    expect(history.value.events).toEqual([event])
  })

  it('saves files only where the user chooses, with a checked name', async () => {
    expect(await call('save-csv', '../../evil.csv', 'a;b')).toMatchObject({ ok: false, message: 'Nome del file non valido.' })
    expect(await call('save-csv', 'Vedetta programmi.txt', 'a;b')).toMatchObject({ ok: false, message: 'Nome del file non valido.' })
    expect(await call('save-csv', 'Vedetta programmi.csv', 42)).toMatchObject({ ok: false, message: 'Contenuto non valido.' })
    expect(await call('save-csv', 'Vedetta programmi 2026-12-22.csv', 'a;b')).toEqual({ ok: true, value: { saved: false, path: null } })
    expect(await call('save-pdf', 'Vedetta rapporto 2026-12-22.pdf')).toEqual({ ok: true, value: { saved: false, path: null } })
  })

  it('reads the Windows Update history of the invented PC', async () => {
    const answer = (await call('patches')) as { value: { source: string; entries: { kb: string | null; outcome: string; code: string | null }[] } }
    expect(answer.value.source).toBe('wua')
    expect(answer.value.entries.find(entry => entry.kb === 'KB5132061')).toMatchObject({ outcome: 'non-riuscito', code: '0x800F0993' })
  })

  it('serves the invented PC and simulates updates in demo mode', async () => {
    const inventory = (await call('inventory')) as { value: { programs: unknown[]; os: { currentBuild: string } } }
    expect(inventory.value.programs).toHaveLength(23)
    expect(inventory.value.os.currentBuild).toBe('26200')
    expect(await call('upgrade', '7zip.7zip')).toEqual({ ok: true, value: { ok: true, status: 'Ok', rebootRequired: false, message: null } })
  })
})
