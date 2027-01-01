import { describe, expect, it } from 'vitest'
import {
  bruneiNow,
  daysBetween,
  formatNumber,
  moonWatch,
  shiftDate,
  type HijriMonth,
} from './index.ts'
import {
  FIRST_MOON_YEAR,
  LAST_MOON_YEAR,
  calculatedStart,
  comingMonth,
  conjunctionOf,
  eveningAt,
  moonForecast,
  skyAt,
  stepMonth,
} from './moon.ts'

// The printed Taqwim, from Rejab 1448.
const TAQWIM = [
  '2026-12-11', '2027-01-10', '2027-02-08', '2027-03-10', '2027-04-09', '2027-05-08',
  '2027-06-06', '2027-07-06', '2027-08-04', '2027-09-02', '2027-10-02', '2027-10-31',
  '2027-11-30', '2027-12-30',
]
const months: HijriMonth[] = TAQWIM.map((start, i) => ({
  year: 1448 + Math.floor((i + 6) / 12),
  month: ((i + 6) % 12) + 1,
  published: start,
  start,
  moonSeen: null,
}))
const clock = (at: Date) => {
  const { minutes } = bruneiNow(at)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}
const minutesApart = (at: Date, hour: number, minute: number) =>
  Math.abs(bruneiNow(at).seconds / 60 - (hour * 60 + minute))

// specs/moon-sighting/spec.md — the Survey Department's table for Syawal 1447.
describe('against the Survey Department, 19 March 2026', () => {
  it('has the new moon at the same minute', () => {
    expect(clock(conjunctionOf({ year: 1447, month: 10 }))).toBe('9:24')
  })

  it.each([
    ['tanjungBatu', 31, 43, 2.521, 4.778],
    ['bukitAgok', 32, 43, 2.294, 4.799],
    ['bukitAmbog', 32, 44, 2.451, 4.881],
    ['bukitLumut', 33, 45, 2.435, 4.858],
  ] as const)('agrees at %s', (site, sunset, moonset, altitude, elongation) => {
    const evening = eveningAt(site, '2026-03-19')
    expect(minutesApart(evening.sunset, 18, sunset)).toBeLessThan(1.5)
    expect(minutesApart(evening.moonset, 18, moonset)).toBeLessThan(1.5)
    expect(Math.abs(evening.minutesUp - 12)).toBeLessThanOrEqual(1)
    expect(Math.abs(evening.sky.moon.altitude - altitude)).toBeLessThan(0.2)
    expect(Math.abs(evening.sky.elongation - elongation)).toBeLessThan(0.2)
    expect([evening.highEnough, evening.farEnough]).toEqual([false, false])
  })

  it('points the lit edge down, towards the sun', () => {
    const { tilt, moon, sun } = eveningAt('tanjungBatu', '2026-03-19').sky
    expect(moon.azimuth).toBeGreaterThan(sun.azimuth)
    // Below and to the left: between straight down (180) and left (270).
    expect((tilt + 360) % 360).toBeGreaterThan(180)
    expect((tilt + 360) % 360).toBeLessThan(270)
  })
})

describe('the forecast', () => {
  it('gives every start in the Taqwim', () => {
    expect(months.map(calculatedStart)).toEqual(TAQWIM)
  })

  it('keeps every month at 29 or 30 days', () => {
    let previous = calculatedStart({ year: FIRST_MOON_YEAR, month: 1 })
    for (let index = 2; index <= (LAST_MOON_YEAR - FIRST_MOON_YEAR + 1) * 12; index++) {
      const month = stepMonth({ year: FIRST_MOON_YEAR, month: 1 }, index - 1)
      const start = calculatedStart(month)
      expect([29, 30], `${month.year}-${month.month}`).toContain(daysBetween(previous, start))
      previous = start
    }
  }, 60_000)

  it('explains Syaaban 1448: high enough, too close to the sun', () => {
    const forecast = moonForecast({ year: 1448, month: 8 }, months, '2027-01-01')
    expect(forecast).toMatchObject({
      evening: '2027-01-08',
      visible: false,
      start: '2027-01-10',
      basis: 'taqwim',
      tentative: false,
    })
    for (const site of forecast.sites) {
      expect([site.highEnough, site.farEnough]).toEqual([true, false])
    }
  })

  it('lets an announcement win, and waits for it where there is one to come', () => {
    const ramadan = { year: 1448, month: 9 }
    expect(moonForecast(ramadan, months, '2027-01-01').tentative).toBe(true)
    const seen = months.map((m) => (m.month === 9 ? { ...m, moonSeen: false } : m))
    expect(moonForecast(ramadan, seen, '2027-01-01')).toMatchObject({
      basis: 'announced',
      moonSeen: false,
      tentative: false,
    })
  })

  it('works outside the known calendar, and with none', () => {
    for (const known of [months, []]) {
      const forecast = moonForecast({ year: 1449, month: 9 }, known, '2027-01-01')
      expect(forecast.basis).toBe('calculated')
      expect(forecast.start).toBe(calculatedStart({ year: 1449, month: 9 }))
    }
    expect(moonForecast({ year: 1448, month: 7 }, months, '2027-01-01').evening).toBe('2026-12-09')
  })

  it('finds the next month to start, with or without the calendar', () => {
    for (const known of [months, []]) {
      expect(comingMonth(known, '2027-01-01')).toEqual({ year: 1448, month: 8 })
      expect(comingMonth(known, '2027-01-10')).toEqual({ year: 1448, month: 9 })
    }
    expect(comingMonth(months, '2028-03-01').year).toBe(1449)
  })

  it('steps over a year and stops at the ends', () => {
    expect(stepMonth({ year: 1448, month: 12 }, 1)).toEqual({ year: 1449, month: 1 })
    expect(stepMonth({ year: 1449, month: 1 }, -1)).toEqual({ year: 1448, month: 12 })
    expect(stepMonth({ year: LAST_MOON_YEAR, month: 12 }, 1)).toEqual({ year: LAST_MOON_YEAR, month: 12 })
  })

  it('sinks the moon after the sun', () => {
    const { moonset, sky } = eveningAt('bukitAgok', '2027-01-08')
    const later = skyAt('bukitAgok', moonset)
    expect(later.moon.altitude).toBeLessThan(0)
    expect(later.sun.altitude).toBeLessThan(sky.sun.altitude)
  })
})

describe('moonWatch', () => {
  const on = (today: string, moonSeen: boolean | null = null) =>
    moonWatch(months.map((m) => (m.month === 9 ? { ...m, moonSeen } : m)), today)

  it('opens seven days before the evening', () => {
    expect(on('2026-12-31')).toBeNull()
    expect(on('2027-01-01')).toMatchObject({ evening: '2027-01-08', days: 7, month: { month: 8 } })
    expect(on('2027-01-08')?.days).toBe(0)
  })
  it('stays until the month starts, as announced', () => {
    expect(on('2027-01-09')?.days).toBe(-1)
    expect(on('2027-01-10')).toBeNull()
    // Ramadan is looked for on 7 February.
    expect(on('2027-02-07', true)?.days).toBe(0)
    expect(on('2027-02-08', true)).toBeNull()
    expect(on('2027-02-08', false)?.days).toBe(-1)
    expect(on(shiftDate('2027-02-08', 1), false)).toBeNull()
  })
  it('says nothing without the calendar', () => {
    expect(moonWatch([], '2027-01-01')).toBeNull()
  })
})

it('writes decimals in the locale', () => {
  expect(formatNumber(6.4, 'en', 1)).toBe('6.4')
  expect(formatNumber(5, 'en', 1)).toBe('5.0')
  expect(formatNumber(1448, 'en')).toBe('1,448')
})
