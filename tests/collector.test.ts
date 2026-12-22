import { describe, expect, it } from 'vitest'
import { extractJson, readInventory, readUpdates, readUpgrade, WINGET_ID } from '../src/lib/collector.ts'

describe('extractJson', () => {
  it('finds the marked line among other output, with or without BOM', () => {
    const out = '\uFEFFWARNING: something else\r\nVEDETTA_JSON:{"schema":1}\r\n'
    expect(extractJson(out)).toEqual({ schema: 1 })
  })

  it('fails clearly when the script printed nothing useful', () => {
    expect(() => extractJson('Import-Module : error\n')).toThrow('Lo script non ha restituito dati.')
  })
})

describe('readInventory', () => {
  it('keeps checked fields and drops entries without a name', () => {
    const inventory = readInventory({
      schema: 1,
      collectedAt: '2026-12-22T09:00:00.0000000Z',
      os: { productName: 'Windows 10 Pro', currentBuild: '26200', ubr: 9960, architecture: 'AMD64', extra: 'ignored' },
      programs: [
        { name: '7-Zip 23.01 (x64)', version: '23.01', publisher: 'Igor Pavlov', view: 'native', key: '7-Zip' },
        { name: '', version: '1.0' },
        { name: 'Strange\u0007Name', version: 12, view: 'somewhere' }
      ]
    })
    expect(inventory.os).toMatchObject({ productName: 'Windows 10 Pro', currentBuild: '26200', ubr: 9960, displayVersion: null })
    expect(inventory.programs).toHaveLength(2)
    expect(inventory.programs[1]).toMatchObject({ name: 'Strange Name', version: '12', view: 'native' })
  })

  it('cuts very long values', () => {
    const inventory = readInventory({ schema: 1, os: {}, programs: [{ name: 'x'.repeat(1000) }] })
    expect(inventory.programs[0].name).toHaveLength(300)
  })

  it('refuses another format', () => {
    expect(() => readInventory({ programs: [] })).toThrow("L'inventario non ha il formato atteso.")
  })
})

describe('WinGet results', () => {
  it('accepts only valid package ids', () => {
    expect(WINGET_ID.test('7zip.7zip')).toBe(true)
    expect(WINGET_ID.test('Notepad++.Notepad++')).toBe(true)
    expect(WINGET_ID.test('Bad Id; Remove-Item')).toBe(false)
    expect(WINGET_ID.test('-starts-with-dash')).toBe(false)

    const updates = readUpdates({
      status: 'ok',
      packages: [
        { name: '7-Zip 23.01 (x64)', id: '7zip.7zip', installedVersion: '23.01', availableVersions: ['25.01'], isUpdateAvailable: true, source: 'winget' },
        { name: 'Evil', id: 'x & calc', isUpdateAvailable: true }
      ]
    })
    expect(updates.status === 'ok' && updates.packages.map(p => p.id)).toEqual(['7zip.7zip'])
  })

  it('passes the missing module and errors through', () => {
    expect(readUpdates({ status: 'module-missing', message: null })).toEqual({ status: 'module-missing', message: null })
    expect(readUpdates({ status: 'weird' })).toEqual({ status: 'winget-error', message: null })
  })

  it('reads the outcome of an update', () => {
    expect(readUpgrade({ ok: true, status: 'Ok', rebootRequired: true, message: null })).toEqual({
      ok: true,
      status: 'Ok',
      rebootRequired: true,
      message: null
    })
    expect(readUpgrade({ ok: 'yes' }).ok).toBe(false)
  })
})
