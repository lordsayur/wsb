import { describe, expect, it } from 'vitest'
import { cleanEntries, liveValues, mergeEntries, stampEntries } from './personalData.ts'
import {
  ZIKIR_SAMPLES,
  limitReached,
  listZikir,
  parseZikir,
  removeZikir,
  resetChoices,
  zikirData,
  zikirPosition,
  type ZikirBook,
} from './zikir.ts'

// specs/tasbih/spec.md — zikir with limits.
const FATIMAH = [
  { name: 'Subhanallah', target: 33 },
  { name: 'Alhamdulillah', target: 33 },
  { name: 'Allahu Akbar', target: 34 },
]
const samples = ZIKIR_SAMPLES.map(({ id, limits }) => ({
  id, name: id, limits: limits.map((limit) => ({ name: limit.id, target: limit.target })),
}))
const own = { name: 'Selawat', limits: [{ name: '', target: 10 }] }

describe('counting', () => {
  it('goes from one limit to the next and stops at the end', () => {
    const at = (total: number) => {
      const { index, count, complete } = zikirPosition(FATIMAH, total)
      return [index, count, complete]
    }
    expect(at(0)).toEqual([0, 0, false])
    expect(at(32)).toEqual([0, 32, false])
    expect(at(33)).toEqual([1, 0, false])
    expect(at(66)).toEqual([2, 0, false])
    expect(at(99)).toEqual([2, 33, false])
    expect(at(100)).toEqual([2, 34, true])
    expect(at(101)).toEqual([2, 34, true])
    // One back from a new limit is the last count of the one before.
    expect(at(33 - 1)).toEqual([0, 32, false])
  })
  it('knows which limit a count finished', () => {
    expect([0, 32, 33, 34, 66, 99, 100].map((n) => limitReached(FATIMAH, n))).toEqual([
      null, null, 0, null, 1, null, 2,
    ])
  })
  it('offers each different place a reset can go back to', () => {
    const at = (total: number) => resetChoices(FATIMAH, total).map((c) => [c.to, c.index, c.total])
    const start = ['start', 0, 0]
    expect(at(0)).toEqual([])
    expect(at(12)).toEqual([start])
    // The start of the second limit, where one back is the beginning.
    expect(at(33)).toEqual([start])
    expect(at(45)).toEqual([['limit', 1, 33], start])
    expect(at(66)).toEqual([['previous', 1, 33], start])
    expect(at(78)).toEqual([['limit', 2, 66], ['previous', 1, 33], start])
    expect(at(100)).toEqual(at(78))
    expect(resetChoices([{ name: '', target: 100 }], 100).map((c) => c.to)).toEqual(['start'])
  })
  it('stays in range when the limits were cut meanwhile', () => {
    expect(zikirPosition(FATIMAH.slice(0, 1), 80)).toMatchObject({ index: 0, count: 33, complete: true })
    expect(zikirPosition(FATIMAH, Number.NaN)).toMatchObject({ index: 0, count: 0 })
  })
})

describe('parseZikir', () => {
  it('tidies names and lets a single limit go without one', () => {
    expect(parseZikir({ name: '  My \n zikir ', limits: [{ name: '', target: 5 }] })).toEqual({
      name: 'My zikir', limits: [{ name: '', target: 5 }],
    })
    expect(parseZikir({ name: 'x'.repeat(90), limits: [{ target: 5 }] })?.name).toHaveLength(60)
  })
  it('refuses what cannot be counted', () => {
    const limit = { name: 'a', target: 5 }
    for (const bad of [
      null, {}, { name: ' ', limits: [limit] }, { name: 'a', limits: [] },
      { name: 'a', limits: [limit, { name: '', target: 5 }] },
      { name: 'a', limits: Array(21).fill(limit) },
      ...[0, -1, 1.5, 10000, '5', null].map((target) => ({ name: 'a', limits: [{ name: 'a', target }] })),
    ]) expect(parseZikir(bad)).toBeNull()
  })
})

describe('the list', () => {
  const ids = (book: ZikirBook) => listZikir(book, samples).map(({ id }) => id)
  it('starts with the samples; edits and deletions hold', () => {
    expect(ids({})).toEqual(['tahlil', 'fatimah'])
    expect(ids({ zb: own, za: own })).toEqual(['tahlil', 'fatimah', 'za', 'zb'])
    expect(listZikir({ tahlil: own }, samples)[0]).toEqual({ ...own, id: 'tahlil' })
    expect(ids(removeZikir({ za: own, tahlil: own }, 'tahlil'))).toEqual(['fatimah', 'za'])
    expect(removeZikir({ za: own }, 'za')).toEqual({})
  })
  it('syncs one by one, deletions included', () => {
    const save = (entries: object, book: ZikirBook, now: number) =>
      stampEntries(entries as never, zikirData.toValues(book), now)
    const base = save({}, { za: own }, 1)
    const a = save(base, { za: own, tahlil: false }, 10)
    const b = save(base, { zb: own }, 20)
    const both = zikirData.fromValues(liveValues(mergeEntries(a, b)))
    expect(both).toEqual({ tahlil: false, zb: own })
  })
  it('drops what it cannot read, such as the counts kept here before', () => {
    const entry = (v: unknown) => ({ v, at: 5 })
    expect(cleanEntries(zikirData, {
      count: entry(33), 'zikir/za': entry({ name: '' }), 'zikir/__proto__': entry(own),
      'zikir/zc': entry(false), 'zikir/zb': entry(own),
    })).toEqual({ 'zikir/zb': entry(own) })
  })
})
