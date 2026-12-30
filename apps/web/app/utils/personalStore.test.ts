import { beforeEach, describe, expect, it, vi } from 'vitest'
import { liveValues } from '@wsb/core'
import { fastingStore, readEntries, storageKey, tasbihStore, writeEntries } from './personalStore'

// specs/personal-data/spec.md — the device's copy.
let store: Map<string, string>
let full = false

beforeEach(() => {
  store = new Map()
  full = false
  // Node 20, which CI runs, has none.
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('QuotaExceededError')
      store.set(key, value)
    },
    removeItem: (key: string) => store.delete(key),
  })
  writeEntries('tasbih', {})
  store.clear()
})

const zikir = { name: 'Selawat', limits: [{ name: '', target: 10 }] }
const fasts = JSON.stringify({ years: [{ year: 1447, undated: 4, days: {} }], repayments: [] })

describe('readEntries', () => {
  it('takes over what an earlier version saved, once', () => {
    store.set('wsb.fasting.v1', fasts)
    expect(liveValues(readEntries(fastingStore))).toEqual({ 'year/1447': 4 })
    expect([...store.keys()]).toEqual([storageKey('fasting')])
    expect(readEntries(fastingStore)).toEqual({ 'year/1447': { v: 4, at: 1 } })
  })

  it('keeps the old copy when the new one cannot be saved', () => {
    store.set('wsb.fasting.v1', fasts)
    full = true
    expect(readEntries(fastingStore)).toEqual({ 'year/1447': { v: 4, at: 1 } })
    expect(store.get('wsb.fasting.v1')).toBe(fasts)
    full = false
    writeEntries('fasting', {})
  })

  it('leaves the free count where it was', () => {
    store.set('wsb.tasbihCount', '33')
    expect(readEntries(tasbihStore)).toEqual({})
    expect(store.get('wsb.tasbihCount')).toBe('33')
  })

  it('reads nothing from an empty or damaged store', () => {
    expect(readEntries(tasbihStore)).toEqual({})
    store.set(storageKey('tasbih'), '{oops')
    expect(readEntries(tasbihStore)).toEqual({})
  })

  it('keeps what could not be saved until the app closes', () => {
    const at = (time: number) => ({ 'zikir/za': { v: zikir, at: time } })
    full = true
    expect(writeEntries('tasbih', at(9))).toBe(false)
    expect(readEntries(tasbihStore)).toEqual(at(9))
    full = false
    expect(writeEntries('tasbih', at(10))).toBe(true)
    expect(readEntries(tasbihStore)).toEqual(at(10))
  })
})
