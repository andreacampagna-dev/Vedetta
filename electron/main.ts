// The Windows app. The window shows the built page (folder dist); this side
// does only what a page cannot: run the PowerShell scripts, download the
// public data, keep settings and the encrypted NVD key.

import { readFile, writeFile } from 'node:fs/promises'
import { extname, join, sep } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, protocol, session, shell, type IpcMainInvokeEvent } from 'electron'
import { readInventory, readUpdates, readUpgrade, WINGET_ID } from '../src/lib/collector.ts'
import { readPatches } from '../src/lib/patches.ts'
import type { Platform, Progress } from '../src/lib/types.ts'
import { DemoPc } from '../src/demo/demo-pc.ts'
import { checkTarget, clearCache, eolProduct, epssScores, kevCatalog, nvdProduct } from './network.ts'
import { runScript } from './powershell.ts'
import { getSettings, loadHistory, loadReport, nvdKey, saveHistory, saveReport, setNvdKey, setSettings } from './store.ts'

const SCHEME = 'app'
const HOST = 'vedetta'
const ORIGIN = `${SCHEME}://${HOST}/`
const DIST = join(__dirname, '..', 'dist')

const DEMO = process.platform !== 'win32' || process.env.VEDETTA_DEMO === '1'
const demoPc = DEMO ? new DemoPc() : null

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  // The page never connects anywhere: downloads happen on this side
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join('; ')

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json'
}

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])

function serveApp() {
  protocol.handle(SCHEME, async request => {
    const url = new URL(request.url)
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname
    const file = join(DIST, decodeURIComponent(pathname))
    // Only files inside dist can be read
    if (url.host !== HOST || !file.startsWith(DIST + sep)) return new Response('Not found', { status: 404 })
    try {
      const body = await readFile(file)
      return new Response(body, {
        headers: {
          'Content-Type': MIME_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
          'Content-Security-Policy': CONTENT_SECURITY_POLICY,
          'X-Content-Type-Options': 'nosniff'
        }
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

// ---- Links ----

const EXTERNAL_HOSTS = new Set([
  'nvd.nist.gov',
  'www.cisa.gov',
  'endoflife.date',
  'www.first.org',
  'learn.microsoft.com',
  'support.microsoft.com',
  'github.com'
])

function allowedExternal(url: string): boolean {
  if (url === 'ms-settings:windowsupdate') return process.platform === 'win32'
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || !EXTERNAL_HOSTS.has(parsed.hostname)) return false
    if (parsed.hostname !== 'github.com') return true
    // Only the Vedetta repository; GitHub ignores the case of owner and repository names
    const path = parsed.pathname.toLowerCase()
    return path === '/andreacampagna-dev/vedetta' || path.startsWith('/andreacampagna-dev/vedetta/')
  } catch {
    return false
  }
}

// ---- Requests from the window ----

type Envelope = { ok: true; value: unknown } | { ok: false; message: string; details: string | null }

// Answers only the app's own page, and turns errors into plain data
function handle(channel: string, task: (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown> | unknown) {
  ipcMain.handle(`vedetta:${channel}`, async (event, ...args): Promise<Envelope> => {
    if (!event.senderFrame?.url.startsWith(ORIGIN)) return { ok: false, message: 'Richiesta non permessa.', details: null }
    try {
      return { ok: true, value: await task(event, ...args) }
    } catch (error) {
      const err = error as Error & { details?: string }
      return { ok: false, message: err.message || 'Errore imprevisto.', details: err.details ?? null }
    }
  })
}

function progressTo(event: IpcMainInvokeEvent) {
  return (progress: Progress) => {
    if (!event.sender.isDestroyed()) event.sender.send('vedetta:progress', progress)
  }
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// ---- Saving the reports (PDF and CSV) ----

// Only the name is suggested by the window; where to save is chosen by the user
const FILE_NAME = /^[\p{L}\p{N} ._-]{1,100}$/u
const MAX_CSV = 5 * 1024 * 1024

function checkName(name: unknown, extension: string): string {
  if (typeof name !== 'string' || !FILE_NAME.test(name) || !name.toLowerCase().endsWith(extension)) throw new Error('Nome del file non valido.')
  return name
}

async function askWhere(event: IpcMainInvokeEvent, name: string, filter: { name: string; extensions: string[] }) {
  const options = { defaultPath: join(app.getPath('documents'), name), filters: [filter] }
  const owner = BrowserWindow.fromWebContents(event.sender)
  const answer = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
  return answer.canceled || !answer.filePath ? null : answer.filePath
}

function registerHandlers() {
  handle('platform', (): Platform => ({ mode: DEMO ? 'demo' : 'windows', runtime: 'electron', appVersion: app.getVersion() }))

  handle('inventory', async () => (demoPc ? demoPc.inventory() : readInventory(await runScript('inventory', [], 90_000))))

  handle('updates', async () => (demoPc ? demoPc.updates() : readUpdates(await runScript('updates', [], 240_000))))

  // Windows Update can take a while to answer on a PC with a long history
  handle('patches', async () => readPatches(demoPc ? demoPc.patches() : await runScript('patches', [], 120_000)))

  handle('install-module', async () => {
    if (demoPc) return { ok: false, message: 'Non disponibile in modalità prova.' }
    const result = (await runScript('install-module', [], 300_000)) as { ok?: unknown; message?: unknown }
    return { ok: result.ok === true, message: typeof result.message === 'string' ? result.message.slice(0, 500) : null }
  })

  handle('upgrade', async (_event, id) => {
    if (typeof id !== 'string' || !WINGET_ID.test(id)) throw new Error('Identificativo WinGet non valido.')
    if (demoPc) {
      await delay(1500)
      return demoPc.upgrade(id)
    }
    // Installers can take a while, and wait for the UAC prompt
    return readUpgrade(await runScript('upgrade', ['-Id', id], 30 * 60_000))
  })

  handle('kev', () => kevCatalog())
  handle('nvd', async (event, target) => nvdProduct(checkTarget(target), await nvdKey(), progressTo(event)))
  handle('epss', (_event, ids) => epssScores(ids))
  handle('eol', (_event, product) => eolProduct(product))

  handle('get-settings', () => getSettings())
  handle('set-settings', async (_event, patch) => {
    const settings = await setSettings(patch)
    nativeTheme.themeSource = settings.theme
    return settings
  })
  handle('set-nvd-key', (_event, key) => setNvdKey(key))
  handle('load-report', () => loadReport())
  handle('save-report', (_event, report) => saveReport(report))
  handle('load-history', () => loadHistory())
  handle('save-history', (_event, history) => saveHistory(history))
  handle('clear-cache', () => clearCache())

  // The page prints itself with its print style sheet (the report layout)
  handle('save-pdf', async (event, name) => {
    const path = await askWhere(event, checkName(name, '.pdf'), { name: 'PDF', extensions: ['pdf'] })
    if (!path) return { saved: false, path: null }
    const pdf = await event.sender.printToPDF({ pageSize: 'A4', printBackground: true, margins: { top: 0.5, bottom: 0.5, left: 0.55, right: 0.55 } })
    await writeFile(path, pdf)
    return { saved: true, path }
  })

  handle('save-csv', async (event, name, content) => {
    if (typeof content !== 'string' || content.length > MAX_CSV) throw new Error('Contenuto non valido.')
    const path = await askWhere(event, checkName(name, '.csv'), { name: 'CSV', extensions: ['csv'] })
    if (!path) return { saved: false, path: null }
    await writeFile(path, content, 'utf8')
    return { saved: true, path }
  })

  handle('open-external', async (_event, url) => {
    if (typeof url !== 'string' || !allowedExternal(url)) return false
    await shell.openExternal(url)
    return true
  })
}

// ---- Window ----

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    title: 'Vedetta',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0E1F24' : '#EEF3F2',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged
    }
  })

  win.once('ready-to-show', () => win.show())

  // Links never open inside the app: allowed ones go to the browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (allowedExternal(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(ORIGIN)) event.preventDefault()
  })

  void win.loadURL(`${ORIGIN}index.html`)
  return win
}

// A second copy would download and write the same files: the open window is shown instead
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let mainWindow: BrowserWindow | null = null

  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', event => event.preventDefault())
  })

  void app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    // The page asks for nothing (camera, notifications...): every request is refused
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    nativeTheme.themeSource = (await getSettings()).theme
    serveApp()
    registerHandlers()
    mainWindow = createWindow()
  })

  app.on('window-all-closed', () => app.quit())
}
