// The invented PC of the demo, with updates that "work": after an update
// the program shows the new version, as on a real PC after WinGet.
// Used by the browser demo and by the Electron app outside Windows.

import type { Inventory, UpdatesResult, UpgradeResult } from '../lib/types.ts'
import { newestVersion } from '../lib/version.ts'
import { DEMO_INVENTORY, DEMO_UPDATES } from './inventory.ts'
import { DEMO_PATCHES } from './patches.ts'

// "7.11.0" -> "7.11", as many registry names write it
const short = (version: string) => version.replace(/(\.0)+$/, '')

export class DemoPc {
  private programs = structuredClone(DEMO_INVENTORY.programs)
  private packages = structuredClone(DEMO_UPDATES.status === 'ok' ? DEMO_UPDATES.packages : [])

  inventory(): Inventory {
    return { ...structuredClone(DEMO_INVENTORY), collectedAt: new Date().toISOString(), programs: structuredClone(this.programs) }
  }

  updates(): UpdatesResult {
    return { status: 'ok', packages: structuredClone(this.packages) }
  }

  // As patches.ps1 prints it: the app reads it with the same code as on Windows
  patches(): unknown {
    return structuredClone(DEMO_PATCHES)
  }

  upgrade(id: string): UpgradeResult {
    const pkg = this.packages.find(p => p.id === id)
    const target = pkg ? newestVersion(pkg.availableVersions) : null
    if (!pkg || !pkg.isUpdateAvailable || !target) {
      return { ok: false, status: 'NoApplicableUpgrade', rebootRequired: false, message: 'WinGet: nessun aggiornamento applicabile.' }
    }
    const program = this.programs.find(p => p.name === pkg.name)
    if (program) {
      // Some registry names contain the version ("7-Zip 23.01 (x64)", "WinRAR 7.11"): it changes too
      const old = program.version ?? ''
      if (old && program.name.includes(old)) program.name = program.name.replace(old, target)
      else if (old && program.name.includes(short(old))) program.name = program.name.replace(short(old), short(target))
      program.version = target
      pkg.name = program.name
    }
    pkg.installedVersion = target
    pkg.isUpdateAvailable = false
    return { ok: true, status: 'Ok', rebootRequired: false, message: null }
  }
}
