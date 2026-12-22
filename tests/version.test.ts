import { describe, expect, it } from 'vitest'
import { compareVersions, newestVersion, parseVersion } from '../src/lib/version.ts'

describe('parseVersion', () => {
  it('reads the versions programs write in the registry', () => {
    expect(parseVersion('23.01')).toEqual([23, 1])
    expect(parseVersion('6.6.11 (23272)')).toEqual([6, 6, 11])
    expect(parseVersion('ad 9.6.4')).toEqual([9, 6, 4])
    expect(parseVersion('2.6.15-I001')).toEqual([2, 6, 15])
    expect(parseVersion('26.001.21346')).toEqual([26, 1, 21346])
    expect(parseVersion('10.0.26200.10185')).toEqual([10, 0, 26200, 10185])
  })

  it('gives null when there is no number', () => {
    expect(parseVersion(null)).toBeNull()
    expect(parseVersion('')).toBeNull()
    expect(parseVersion('unknown')).toBeNull()
  })
})

describe('compareVersions', () => {
  it('treats missing parts as zero', () => {
    expect(compareVersions([24, 9], [24, 9, 0])).toBe(0)
    expect(compareVersions([3, 8, 10], [3, 8, 20])).toBe(-1)
    expect(compareVersions([143, 0, 3650, 96], [143, 0, 3650, 80])).toBe(1)
  })

  it('compares number by number, not as text', () => {
    expect(compareVersions([3, 10], [3, 9])).toBe(1)
    expect(compareVersions([0, 80, 0, 0], [0, 81])).toBe(-1)
  })
})

describe('newestVersion', () => {
  it('picks the highest readable version', () => {
    expect(newestVersion(['24.09', '25.01', '23.01'])).toBe('25.01')
    expect(newestVersion(['n/a', '7.13.0'])).toBe('7.13.0')
    expect(newestVersion([])).toBeNull()
  })
})
