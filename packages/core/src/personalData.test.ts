import { describe, expect, it } from 'vitest'
import {
  EMPTY_FASTING_LOG,
  dropSurplusPlans,
  fastingData,
  parseFastingLog,
  yearBalances,
  type FastingLog,
} from './fasting.ts'
import {
  cleanEntries,
  countChanges,
  createBackup,
  liveValues,
  mergeEntries,
  parseBackup,
  parseEntries,
  restoreEntries,
  stampEntries,
  type Entries,
} from './personalData.ts'

// specs/personal-data/spec.md — entries, merging and the backup file.
const LOG: FastingLog = {
  years: [
    { year: 1447, undated: 4, days: {}, archived: true },
    { year: 1448, undated: 1, days: { '2027-02-10': 'missed', '2027-02-11': 'fasted' } },
  ],
  repayments: [
    { date: '2027-01-04', year: 1447, done: true },
    { date: '2027-04-01', year: 1448, done: false },
  ],
}
const save = (entries: Entries, log: FastingLog, now: number) =>
  stampEntries(entries, fastingData.toValues(log), now)
const read = (entries: Entries) => fastingData.fromValues(liveValues(entries))
const base = save({}, LOG, 100)

describe('entries', () => {
  it('keeps the fasting log whole', () => {
    expect(read(base)).toEqual(LOG)
    expect(read(parseEntries(JSON.parse(JSON.stringify(base))))).toEqual(LOG)
    expect(read({})).toEqual(EMPTY_FASTING_LOG)
  })

  it('gives a new time only to what changed, later than before', () => {
    expect(save(base, LOG, 900)).toEqual(base)
    // The clock is behind: the change still wins.
    const next = save(base, { ...LOG, repayments: LOG.repayments.slice(0, 1) }, 5)
    expect(next['repayment/2027-04-01']).toEqual({ v: null, at: 101 })
    expect(next['year/1447']).toEqual({ v: 4, at: 100 })
    expect(read(mergeEntries(base, next)).repayments).toHaveLength(1)
  })

  it('merges the same in any order, once or twice', () => {
    const a = save(base, { ...LOG, repayments: [] }, 200)
    const b = save(base, { ...LOG, years: LOG.years.slice(0, 1) }, 200)
    // The same entry changed twice at the very same time.
    const c: Entries = { 'year/1447': { v: 9, at: 200 }, 'year/1446': { v: 2, at: 1 } }
    const d: Entries = { 'year/1447': { v: 10, at: 200 } }
    const all = mergeEntries(mergeEntries(mergeEntries(a, b), c), d)
    expect(mergeEntries(d, mergeEntries(c, mergeEntries(b, a)))).toEqual(all)
    expect(mergeEntries(mergeEntries(b, d), mergeEntries(a, c))).toEqual(all)
    expect(mergeEntries(all, a)).toEqual(all)
  })

  it('keeps changes to different days, and the later one to the same day', () => {
    const day = (date: string, state: 'missed' | 'fasted', now: number) =>
      save(base, {
        ...LOG,
        years: LOG.years.map((item) =>
          item.year === 1448 ? { ...item, days: { ...item.days, [date]: state } } : item),
      }, now)
    const days = (entries: Entries) => read(entries).years.find((item) => item.year === 1448)?.days
    expect(days(mergeEntries(day('2027-02-12', 'missed', 200), day('2027-02-13', 'missed', 300))))
      .toMatchObject({ '2027-02-12': 'missed', '2027-02-13': 'missed' })
    expect(days(mergeEntries(day('2027-02-10', 'fasted', 300), day('2027-02-10', 'missed', 200))))
      .toMatchObject({ '2027-02-10': 'fasted' })
  })

  it('brings a year back for a day logged elsewhere, but not for its archive mark', () => {
    const gone = { 'year/1448': { v: null, at: 500 }, 'day/1448/2027-02-10': { v: 'missed', at: 400 } }
    expect(read(gone).years).toEqual([{ year: 1448, undated: 0, days: { '2027-02-10': 'missed' } }])
    expect(read({ 'archived/1447': { v: true, at: 1 } }).years).toEqual([])
  })

  it('drops the plans two merged copies have too many of', () => {
    const plan = (dates: string[]): FastingLog => ({
      years: [{ year: 1447, undated: 1, days: {} }],
      repayments: dates.map((date) => ({ date, year: 1447, done: false })),
    })
    const merged = read(mergeEntries(
      save({}, plan(['2027-01-04']), 1), save({}, plan(['2027-01-05']), 2),
    ))
    expect(merged.repayments).toHaveLength(2)
    const trimmed = dropSurplusPlans(merged, [])
    expect(trimmed.repayments.map((item) => item.date)).toEqual(['2027-01-04'])
    expect(yearBalances(trimmed, [])[0]).toMatchObject({ left: 1, planned: 1 })
    expect(dropSurplusPlans(trimmed, [])).toBe(trimmed)
  })

  it('drops what does not read as valid', () => {
    expect(parseEntries({ a: { v: 1, at: 0 }, b: { v: 1, at: 1e20 }, c: 4, d: { v: 1, at: 2 } }))
      .toEqual({ d: { v: 1, at: 2 } })
    for (const bad of [null, [], 'x', 3]) expect(parseEntries(bad)).toEqual({})
    const clean = cleanEntries(fastingData, {
      'year/1447': { v: 99, at: 5 },
      'day/1447/nope': { v: 'missed', at: 5 },
      '__proto__/x': { v: 1, at: 5 },
      'repayment/2027-01-04': { v: null, at: 5 },
    })
    expect(clean).toEqual({
      'year/1447': { v: 30, at: 5 }, 'repayment/2027-01-04': { v: null, at: 5 },
    })
  })
})

describe('backup', () => {
  const file = createBackup({ fasting: base }, '2026-12-29T10:00:00.000Z')
  const backup = parseBackup(file)
  if (typeof backup === 'string') throw new Error(backup)

  it('brings everything back on an empty device, and only once', () => {
    const restored = restoreEntries({}, backup.data.fasting!, 900)
    expect(read(restored)).toEqual(parseFastingLog(LOG))
    expect(restoreEntries(restored, backup.data.fasting!, 999)).toEqual(restored)
    expect(countChanges({}, restored)).toBe(7)
    expect(countChanges(restored, restored)).toBe(0)
  })

  it('adds back what was deleted, keeps later changes and deletes nothing', () => {
    const now = save(base, {
      years: [{ year: 1446, undated: 2, days: {} }, { ...LOG.years[0]!, undated: 6 }],
      repayments: [],
    }, 500)
    const log = read(restoreEntries(now, backup.data.fasting!, 600))
    expect(log.years.map((item) => [item.year, item.undated]).sort())
      .toEqual([[1446, 2], [1447, 6], [1448, 1]])
    expect(log.repayments).toHaveLength(2)
  })

  it('holds no deleted entries', () => {
    const gone = save(base, EMPTY_FASTING_LOG, 200)
    expect(createBackup({ fasting: gone }, '2026-12-29T10:00:00.000Z')).not.toContain('2027-')
  })

  it('refuses other files, damaged ones and newer versions', () => {
    for (const bad of ['', '{', '[]', '{}', 'null', file.slice(0, -5), file.replace('wsb-backup', 'x')]) {
      expect(parseBackup(bad)).toBe('unreadable')
    }
    expect(parseBackup(file.replace('"version": 1', '"version": 2'))).toBe('newer')
    expect(parseBackup(file.replace('2026-12-29T', 'soon'))).toBe('unreadable')
  })
})
