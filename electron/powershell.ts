// Runs the scripts of the collector folder with Windows PowerShell 5.1,
// which every Windows 10 and 11 has. The script path is fixed by the app
// and the only argument ever passed (a WinGet id) is checked first.

import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { app } from 'electron'
import { extractJson } from '../src/lib/collector.ts'

export type Script = 'inventory' | 'updates' | 'patches' | 'upgrade' | 'install-module'

const MAX_OUTPUT = 32 * 1024 * 1024

function scriptPath(script: Script): string {
  // Packaged: resources/collector (outside app.asar, PowerShell cannot read inside it)
  const folder = app.isPackaged ? join(process.resourcesPath, 'collector') : join(app.getAppPath(), 'collector')
  return join(folder, `${script}.ps1`)
}

function powershellPath(): string {
  const root = process.env.SystemRoot ?? 'C:\\Windows'
  return join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

export class ScriptError extends Error {
  readonly details: string
  constructor(message: string, details: string) {
    super(message)
    this.details = details
  }
}

export function runScript(script: Script, args: string[], timeoutMs: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      powershellPath(),
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(script), ...args],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
    )

    let stdout = ''
    let stderr = ''
    let done = false
    const finish = (error: Error | null, value?: unknown) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }

    const timer = setTimeout(() => {
      child.kill()
      finish(new ScriptError('PowerShell non ha risposto in tempo.', `${script}: oltre ${Math.round(timeoutMs / 1000)} secondi`))
    }, timeoutMs)

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk
      if (stdout.length > MAX_OUTPUT) {
        child.kill()
        finish(new ScriptError('La risposta di PowerShell è troppo grande.', script))
      }
    })
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < 64 * 1024) stderr += chunk
    })

    child.on('error', error => finish(new ScriptError('Non riesco ad avviare PowerShell.', error.message)))
    child.on('close', code => {
      try {
        finish(null, extractJson(stdout))
      } catch {
        // Typical case: a group policy that blocks scripts (ExecutionPolicy set by GPO)
        const blocked = /execution of scripts is disabled|esecuzione di script è disabilitata|cannot be loaded|non può essere caricato/i.test(stderr)
        const message = blocked
          ? 'Un criterio di Windows impedisce di eseguire gli script PowerShell di Vedetta.'
          : 'PowerShell non ha restituito i dati attesi.'
        finish(new ScriptError(message, `${script}, uscita ${code}: ${stderr.trim().slice(0, 2000)}`))
      }
    })
  })
}
