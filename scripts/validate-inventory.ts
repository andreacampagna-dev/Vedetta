// Used by the Windows workflow: runs the checks of the app on what the
// PowerShell scripts printed on a real Windows machine (GitHub's runner).
//
//   node scripts/validate-inventory.ts inventory.txt updates.txt

import { readFileSync } from 'node:fs'
import { extractJson, readInventory, readUpdates } from '../src/lib/collector.ts'
import { findEntry, windowsInfo } from '../src/lib/catalog.ts'

const [inventoryFile, updatesFile] = process.argv.slice(2)
if (!inventoryFile) {
  console.error('Usage: node scripts/validate-inventory.ts inventory.txt [updates.txt]')
  process.exit(2)
}

const inventory = readInventory(extractJson(readFileSync(inventoryFile, 'utf8')))
const win = windowsInfo(inventory.os)
console.log(`Windows: ${win.name}, version ${win.version ?? '?'}, NVD product ${win.target?.product ?? 'not mapped'}, ${win.hw ?? '?'}`)
console.log(`Programs: ${inventory.programs.length}`)
for (const program of inventory.programs) {
  const entry = findEntry(program.name)
  console.log(`  ${entry ? `[${entry.key}]`.padEnd(22) : ''.padEnd(22)} ${program.name} ${program.version ?? ''}`)
}
if (inventory.programs.length === 0) throw new Error('No programs found: the registry was not read')
if (!inventory.os.currentBuild) throw new Error('The Windows build is missing')

if (updatesFile) {
  const updates = readUpdates(extractJson(readFileSync(updatesFile, 'utf8')))
  if (updates.status === 'ok') {
    const available = updates.packages.filter(pkg => pkg.isUpdateAvailable)
    console.log(`WinGet: ${updates.packages.length} packages, ${available.length} updates`)
    for (const pkg of available) console.log(`  ${pkg.id} ${pkg.installedVersion ?? '?'} -> ${pkg.availableVersions[0] ?? '?'}`)
  } else {
    // GitHub's Windows Server image may lack App Installer: this is reported, not a failure
    console.log(`WinGet: ${updates.status} ${updates.message ?? ''}`)
  }
}
