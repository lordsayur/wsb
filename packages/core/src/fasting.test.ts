import { describe, expect, it } from 'vitest'
import { applySightings, type HijriMonth } from './calendar.ts'
import {
  EMPTY_FASTING_LOG,
  answerRepayment,
  canRepayOn,
  hijriDayOf,
  logDay,
  parseFastingLog,
  ramadanDays,
  ramadanMasihiYears,
  ramadans,
  removeYear,
  repaymentOrder,
  repaymentStatus,
  setArchived,
  setMissed,
  toggleRepayment,
  upcomingRepayments,
  yearBalances,
} from './fasting.ts'

// specs/fasting/spec.md — the months as seeded from the 2027 Taqwim.
const STARTS = [
  [1448, 7, '2026-12-11'], [1448, 8, '2027-01-10'], [1448, 9, '2027-02-08'],
  [1448, 10, '2027-03-10'], [1448, 11, '2027-04-09'], [1448, 12, '2027-05-08'],
  [1449, 1, '2027-06-06'], [1449, 2, '2027-07-06'], [1449, 3, '2027-08-04'],
  [1449, 4, '2027-09-02'], [1449, 5, '2027-10-02'], [1449, 6, '2027-10-31'],
  [1449, 7, '2027-11-30'], [1449, 8, '2027-12-30'],
] as const
const months = (syawalSeen: boolean | null = null): HijriMonth[] =>
  applySightings(
    STARTS.map(([year, month, published]) => ({
      year, month, published, start: published,
      moonSeen: month === 10 ? syawalSeen : null,
    })),
  )
const TODAY = '2026-12-29'
const owing = (year: number, count: number, log = EMPTY_FASTING_LOG) =>
  setMissed(log, months(), year, count)
const balance = (log: Parameters<typeof yearBalances>[0], year: number) =>
  yearBalances(log, months()).find((item) => item.year === year)!

describe('Ramadan dates', () => {
  it('finds the latest and the next Ramadan around today', () => {
    const { latest, next } = ramadans(months(), TODAY)
    expect(latest).toMatchObject({ year: 1447, estimated: true })
    expect(next).toEqual({ year: 1448, start: '2027-02-08', end: '2027-03-09', estimated: false, tentative: true })
  })

  it('is tentative until the sighting is recorded, and estimated beyond the calendar', () => {
    const seen = months().map((month) => (month.month === 9 ? { ...month, moonSeen: true } : month))
    expect(ramadans(seen, TODAY).next).toMatchObject({ estimated: false, tentative: false })
    expect(ramadans([], TODAY).next).toMatchObject({ estimated: true, tentative: false })
  })

  it('counts Ramadan itself as the latest, from its first day to its last', () => {
    for (const day of ['2027-02-08', '2027-03-09', '2027-03-10', '2027-11-01']) {
      expect(ramadans(months(), day).latest.year).toBe(1448)
    }
  })

  it('estimates past the months known, without skipping the first day', () => {
    const { next } = ramadans(months(), '2027-04-01')
    expect(next).toMatchObject({ year: 1449, estimated: true })
    expect(hijriDayOf(months(), next.start)).toMatchObject({ month: 9, day: 1 })
  })

  it('works with no months at all', () => {
    expect(ramadans([], TODAY).next).toMatchObject({ year: 1448, estimated: true })
  })
})

describe('ramadanMasihiYears', () => {
  it('names the Masihi year, or both when Ramadan crosses New Year', () => {
    for (const known of [months(), []]) {
      expect(ramadanMasihiYears(known, 1448)).toEqual([2027, 2027])
      expect(ramadanMasihiYears(known, 1447)).toEqual([2026, 2026])
      expect(ramadanMasihiYears(known, 1419)).toEqual([1998, 1999])
    }
  })

  it('lands in Ramadan for every year on offer', () => {
    // A Hijri year is short, so a Masihi year is never skipped nor goes back.
    for (let year = 1379; year <= 1448; year++) {
      const [first] = ramadanMasihiYears(months(), year)
      const [next] = ramadanMasihiYears(months(), year + 1)
      expect(next - first === 0 || next - first === 1).toBe(true)
    }
  })
})

describe('missed fasts', () => {
  it('adds logged days to the number entered', () => {
    let log = owing(1448, 2)
    log = logDay(log, months(), '2027-02-10', 'missed', '2027-02-10')
    expect(balance(log, 1448).missed).toBe(3)
    // The number never drops below the days logged.
    expect(balance(setMissed(log, months(), 1448, 0), 1448).missed).toBe(1)
    log = logDay(log, months(), '2027-02-10', 'fasted', '2027-02-10')
    expect(balance(log, 1448).missed).toBe(2)
    expect(ramadanDays(log, months(), 1448, '2027-02-10')[2]).toEqual({
      date: '2027-02-10', day: 3, state: 'fasted',
    })
  })

  it('offers dates from Ramadan 1448 on, while they are certain', () => {
    const dates = (year: number, today: string, known = months()) =>
      ramadanDays(EMPTY_FASTING_LOG, known, year, today)
    // 1447 only ever takes a number, even were its month known.
    const past = { year: 1447, month: 9, published: '2026-02-19', start: '2026-02-19', moonSeen: true }
    expect(dates(1447, TODAY, [past, ...months()])).toEqual([])
    expect(dates(1448, '2027-02-07')).toEqual([])
    expect(dates(1448, '2027-02-08')).toHaveLength(30)
    // Still there once a later Ramadan has begun.
    expect(dates(1448, '2028-03-01')[0]).toMatchObject({ date: '2027-02-08', day: 1 })
    // A sighting closes the month at 29 days or keeps its 30th.
    expect(dates(1448, '2027-04-01', months(true))).toHaveLength(29)
    // Estimated: its days while it runs, only a number afterwards.
    const { latest } = ramadans(months(), '2028-02-10')
    expect(latest).toMatchObject({ year: 1449, estimated: true })
    expect(dates(1449, latest.end).length).toBeGreaterThan(28)
    expect(dates(1449, '2028-04-01')).toEqual([])
  })

  it('keeps the dates marked and the number apart', () => {
    const mark = (log: typeof EMPTY_FASTING_LOG, date: string, today = '2028-03-01') =>
      logDay(log, months(), date, 'missed', today)
    let log = mark(mark(owing(1448, 3), '2027-02-10'), '2027-02-11')
    expect(balance(log, 1448)).toMatchObject({ missed: 5, dated: 2, least: 2 })
    log = setMissed(log, months(), 1448, 4)
    expect(balance(log, 1448)).toMatchObject({ missed: 4, dated: 2 })
    log = logDay(log, months(), '2027-02-10', null, '2028-03-01')
    expect(balance(log, 1448)).toMatchObject({ missed: 3, dated: 1 })
    // Together they never pass 30, and clearing the date gives the number back.
    const full = mark(owing(1448, 30), '2027-02-10')
    expect(balance(full, 1448)).toMatchObject({ missed: 30, dated: 1 })
    expect(balance(logDay(full, months(), '2027-02-10', null, '2028-03-01'), 1448))
      .toMatchObject({ missed: 30, dated: 0 })
  })

  it('lists a year asked for, though nothing is recorded in it', () => {
    const list = (log = EMPTY_FASTING_LOG) => yearBalances(log, months(), 1448)
    expect(list()).toMatchObject([{ year: 1448, missed: 0, empty: true }])
    expect(list(owing(1447, 2)).map((row) => row.year)).toEqual([1447, 1448])
    expect(list(owing(1448, 2))).toMatchObject([{ year: 1448, missed: 2 }])
  })

  it('logs only days of Ramadan that have come', () => {
    expect(logDay(EMPTY_FASTING_LOG, months(), '2027-02-11', 'missed', '2027-02-10'))
      .toBe(EMPTY_FASTING_LOG)
    expect(logDay(EMPTY_FASTING_LOG, months(), TODAY, 'missed', TODAY)).toBe(EMPTY_FASTING_LOG)
  })

  it('stops counting a logged day that a sighting moves out of Ramadan', () => {
    const log = logDay(EMPTY_FASTING_LOG, months(), '2027-03-09', 'missed', '2027-03-09')
    expect(yearBalances(log, months())[0]!.missed).toBe(1)
    expect(yearBalances(log, months(true))[0]!.missed).toBe(0)
  })

  it('keeps a count between 0 and 30, and removes only an empty year', () => {
    expect(balance(owing(1447, 99), 1447).missed).toBe(30)
    expect(balance(owing(1447, -4), 1447).missed).toBe(0)
    expect(removeYear(owing(1447, 0), months(), 1447).years).toEqual([])
    expect(removeYear(owing(1447, 1), months(), 1447).years).toHaveLength(1)
  })
})

describe('repayments', () => {
  const plan = (log: typeof EMPTY_FASTING_LOG, date: string, year: number) =>
    toggleRepayment(log, months(), date, year, TODAY)

  it('plans for the chosen year alone, up to what is left', () => {
    let log = owing(1446, 2, owing(1447, 5))
    for (const day of ['04', '05', '06']) log = plan(log, `2027-01-${day}`, 1446)
    expect(balance(log, 1446)).toMatchObject({ planned: 2, left: 2, toPlan: 0 })
    expect(balance(log, 1447)).toMatchObject({ planned: 0, toPlan: 5 })
    // One date, one repayment: a second tap clears it.
    expect(balance(plan(log, '2027-01-04', 1447), 1446).planned).toBe(1)
  })

  it('repays the latest Ramadan first, then from the oldest', () => {
    const order = (log: typeof EMPTY_FASTING_LOG) =>
      repaymentOrder(yearBalances(log, months()), 1447).map((row) => row.year)
    const older = owing(1446, 2, owing(1444, 1))
    // The latest year owes nothing on record.
    expect(order(older)).toEqual([1444, 1446])
    const all = owing(1447, 1, older)
    expect(order(all)).toEqual([1447, 1444, 1446])
    // A year with every day planned gives way to the next.
    expect(order(plan(all, '2027-01-04', 1447))).toEqual([1444, 1446])
    expect(order(owing(1447, 1))).toEqual([1447])
  })

  it('repays only once confirmed', () => {
    const log = plan(owing(1447, 3), TODAY, 1447)
    expect(repaymentStatus(log.repayments[0]!, months(), TODAY)).toBe('due')
    expect(balance(log, 1447).left).toBe(3)
    expect(balance(answerRepayment(log, TODAY, true), 1447)).toMatchObject({ left: 2, least: 1 })
    expect(answerRepayment(log, TODAY, false).repayments).toEqual([])
  })

  it('records a past day as repaid', () => {
    expect(balance(plan(owing(1447, 3), '2026-12-20', 1447), 1447)).toMatchObject({
      done: 1, left: 2,
    })
  })

  it('drops the latest plans when the count falls', () => {
    let log = owing(1447, 3)
    for (const day of ['12', '04', '08']) log = plan(log, `2027-01-${day}`, 1447)
    log = setMissed(log, months(), 1447, 2)
    expect(log.repayments.map((item) => item.date).sort()).toEqual(['2027-01-04', '2027-01-08'])
  })

  it('archives a repaid year, and brings it back when it owes again', () => {
    const owed = owing(1447, 1)
    expect(setArchived(owed, months(), 1447, true)).toBe(owed)
    expect(balance(owing(1447, 0), 1447).settled).toBe(false)
    const paid = plan(owed, '2026-12-20', 1447)
    const away = setArchived(paid, months(), 1447, true)
    expect(balance(away, 1447)).toMatchObject({ settled: true, archived: true, done: 1 })
    expect(parseFastingLog(JSON.parse(JSON.stringify(away)))).toEqual(away)
    expect(balance(setArchived(away, months(), 1447, false), 1447).archived).toBe(false)
    // Its dates stay taken: a tap clears the day, and the year owes it again.
    const cleared = plan(away, '2026-12-20', 1447)
    expect(balance(cleared, 1447)).toMatchObject({ left: 1, archived: false })
  })

  it('refuses Ramadan, the days fasting is forbidden, and beyond', () => {
    const allowed = (date: string, today: string) =>
      canRepayOn(months(), ramadans(months(), today), date)
    expect(allowed('2027-02-07', TODAY)).toBe(true)
    expect(allowed('2027-02-08', TODAY)).toBe(false)
    expect(allowed('2027-04-01', TODAY)).toBe(false)
    const after = '2027-03-12'
    expect(['2027-03-10', '2027-03-11'].map((day) => allowed(day, after))).toEqual([false, true])
    expect(['16', '17', '18', '19', '20', '21'].map((day) => allowed(`2027-05-${day}`, after)))
      .toEqual([true, false, false, false, false, true])
  })

  it('flags a planned day that a sighting moves onto Aidilfitri', () => {
    const repayment = { date: '2027-03-11', year: 1448, done: false }
    const late = months().map((month) =>
      month.month === 10 ? { ...month, start: '2027-03-11' } : month)
    expect(repaymentStatus(repayment, months(), '2027-03-10')).toBe('planned')
    expect(repaymentStatus(repayment, late, '2027-03-11')).toBe('blocked')
  })
})

describe('upcomingRepayments', () => {
  it('lists the days planned for the next three days, soonest first', () => {
    const at = (date: string, done = false) => ({ date, year: 1447, done })
    const log = {
      years: [{ year: 1447, undated: 9, days: {} }],
      repayments: [
        at('2027-01-01'), at('2027-01-02'), at('2026-12-30'), at(TODAY), at('2026-12-31', true),
      ],
    }
    expect(upcomingRepayments(log, months(), TODAY).map((item) => item.date))
      .toEqual(['2026-12-30', '2027-01-01'])
    // 1 Syawal, on 10 March, cannot be fasted.
    const eid = { ...log, repayments: [at('2027-03-10'), at('2027-03-11')] }
    expect(upcomingRepayments(eid, months(), '2027-03-09').map((item) => item.date))
      .toEqual(['2027-03-11'])
  })
})

describe('parseFastingLog', () => {
  it('returns an empty log for anything unreadable', () => {
    for (const bad of [null, 'x', 4, [], { years: 'no', repayments: 7 }]) {
      expect(parseFastingLog(bad)).toEqual(EMPTY_FASTING_LOG)
    }
  })

  it('keeps the valid entries and round-trips', () => {
    const log = parseFastingLog({
      years: [
        { year: 1447, undated: 45, days: { '2026-02-20': 'missed', nope: 'missed', '2026-02-21': 'x' } },
        { year: 1447, undated: 1 }, { year: 'a' }, null,
      ],
      repayments: [
        { date: '2027-01-04', year: 1447, done: 'yes' },
        { date: '2027-01-04', year: 1447, done: true },
        { date: '2027-01-05', year: 1400 },
      ],
    })
    expect(log).toEqual({
      years: [{ year: 1447, undated: 30, days: { '2026-02-20': 'missed' } }],
      repayments: [{ date: '2027-01-04', year: 1447, done: false }],
    })
    expect(parseFastingLog(JSON.parse(JSON.stringify(log)))).toEqual(log)
  })
})
