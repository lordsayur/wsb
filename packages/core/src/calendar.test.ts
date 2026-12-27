import { describe, expect, it } from 'vitest'
import {
  applySightings,
  hijriDateOf,
  importantDates,
  nextImportantDate,
  parseHijriDate,
  ramadanCountdown,
  sightingDate,
  type HijriMonth,
} from './calendar.js'
import { formatHijriParts, formatShortDate } from './index.js'

// specs/core/spec.md — the months printed in Taqwim 2027.
const PUBLISHED: [year: number, month: number, start: string][] = [
  [1448, 7, '2026-12-11'],
  [1448, 8, '2027-01-10'],
  [1448, 9, '2027-02-08'],
  [1448, 10, '2027-03-10'],
  [1448, 11, '2027-04-09'],
  [1448, 12, '2027-05-08'],
  [1449, 1, '2027-06-06'],
  [1449, 2, '2027-07-06'],
  [1449, 3, '2027-08-04'],
  [1449, 4, '2027-09-02'],
  [1449, 5, '2027-10-02'],
  [1449, 6, '2027-10-31'],
  [1449, 7, '2027-11-30'],
  [1449, 8, '2027-12-30'],
]

function months(sightings: Record<number, boolean> = {}): HijriMonth[] {
  return PUBLISHED.map(([year, month, published]) => ({
    year,
    month,
    published,
    start: published,
    moonSeen: year === 1448 ? (sightings[month] ?? null) : null,
  }))
}

const startOf = (list: HijriMonth[], month: number) =>
  list.find((item) => item.month === month)!.start

const YEAR = { from: '2027-01-01', to: '2027-12-31', today: '2027-01-01' }

describe('applySightings', () => {
  it('keeps the published calendar with no sighting', () => {
    expect(applySightings(months()).map((month) => month.start)).toEqual(
      PUBLISHED.map(([, , start]) => start),
    )
  })

  it('changes nothing when the sighting agrees with the Taqwim', () => {
    // Syaaban has 29 days in print, so a seen moon confirms 8 February.
    expect(startOf(applySightings(months({ 9: true })), 9)).toBe('2027-02-08')
  })

  it('starts a day later and keeps the next month when it still fits', () => {
    const result = applySightings(months({ 9: false }))
    expect(startOf(result, 9)).toBe('2027-02-09')
    // Ramadan goes from 30 days to 29; Syawal stays as printed.
    expect(startOf(result, 10)).toBe('2027-03-10')
  })

  it('moves the next month when it would drop under 29 days', () => {
    // Zulhijjah is printed with 29 days, so a late start pushes Muharram, whose
    // own 30 days take up the slack.
    const result = applySightings(months({ 12: false }))
    expect(startOf(result, 12)).toBe('2027-05-09')
    expect(result.find((m) => m.year === 1449 && m.month === 1)!.start).toBe(
      '2027-06-07',
    )
    expect(result.find((m) => m.year === 1449 && m.month === 2)!.start).toBe(
      '2027-07-06',
    )
  })

  it('restores the published calendar when an answer is reversed or cleared', () => {
    const wrong = applySightings(months({ 12: false }))
    const cleared = wrong.map((month) => ({ ...month, moonSeen: null }))
    expect(applySightings(cleared)).toEqual(months())
    const reversed = wrong.map((month) =>
      month.moonSeen === false ? { ...month, moonSeen: true } : month,
    )
    expect(applySightings(reversed).map((month) => month.start)).toEqual(
      PUBLISHED.map(([, , start]) => start),
    )
  })

  it('never makes a month shorter than 29 or longer than 30 days', () => {
    for (const nine of [true, false])
      for (const ten of [true, false])
        for (const twelve of [true, false]) {
          const list = applySightings(months({ 9: nine, 10: ten, 12: twelve }))
          list.slice(1).forEach((month, index) => {
            const length =
              (Date.parse(month.start) - Date.parse(list[index]!.start)) / 864e5
            expect([29, 30]).toContain(length)
          })
        }
  })
})

describe('sightingDate', () => {
  it('is the 29th of the month before', () => {
    const date = sightingDate(months(), { year: 1448, month: 9 })
    expect(date).toBe('2027-02-07')
    expect(hijriDateOf(months(), date!)).toBe('29 Syaaban 1448 H')
  })

  it('is null without the month before', () => {
    expect(sightingDate(months(), { year: 1448, month: 7 })).toBeNull()
  })
})

describe('Hijri dates', () => {
  it('reads the source spellings and rejects typos', () => {
    expect(parseHijriDate('1 Ramadhan 1447')).toEqual({ year: 1447, month: 9, day: 1 })
    expect(parseHijriDate('21 Rejab 1448 H')).toEqual({ year: 1448, month: 7, day: 21 })
    expect(parseHijriDate('1 1 Ramadan 1447')).toBeNull()
    expect(parseHijriDate('3 Rbiulawal 1448 H')).toBeNull()
  })

  it('labels a day inside the known months only', () => {
    expect(hijriDateOf(months(), '2027-01-01')).toBe('22 Rejab 1448 H')
    expect(hijriDateOf(months(), '2026-12-10')).toBe('')
    expect(hijriDateOf(months(), '2028-03-01')).toBe('')
  })

  it('writes both Muharram spellings in Jawi', () => {
    expect(formatHijriParts('2027-06-06', 'ms-Arab', '1 Muharram 1449 H').month).toBe('محرم')
  })
})

describe('short dates in Jawi', () => {
  it('leave no Latin letters in any month', () => {
    for (let month = 1; month <= 12; month++) {
      const date = `2027-${String(month).padStart(2, '0')}-02`
      expect(formatShortDate(date, 'ms-Arab')).not.toMatch(/[A-Za-z]/)
    }
  })
})

describe('importantDates', () => {
  it('matches the printed Taqwim 2027', () => {
    const list = importantDates(months(), YEAR).map((date) =>
      [
        date.id,
        date.start === date.end ? date.start : `${date.start}..${date.end}`,
        date.hijriDate.replace(/ H$/, ''),
        ...(date.daysOff.length ? [`off ${date.daysOff.join(' ')}`] : []),
        ...(date.fasting ? [date.fasting] : []),
        ...(date.tentative ? ['tentative'] : []),
      ].join(' | '),
    )
    expect(list).toEqual([
      'newYear | 2027-01-01 | 22 Rejab 1448 | off 2027-01-02',
      'israMikraj | 2027-01-06 | 27 Rejab 1448 | off 2027-01-06',
      'nisfuSyaaban | 2027-01-24 | 15 Syaaban 1448',
      'chineseNewYear | 2027-02-06 | 28 Syaaban 1448 | off 2027-02-06',
      'ramadan | 2027-02-08..2027-03-09 | 1 Ramadan 1448 | off 2027-02-08 | tentative',
      'nationalDay | 2027-02-23 | 16 Ramadan 1448 | off 2027-02-23',
      'nuzulQuran | 2027-02-24 | 17 Ramadan 1448 | off 2027-02-24 | tentative',
      'schoolHoliday | 2027-02-25..2027-03-14 | 18 Ramadan 1448',
      'aidilfitri | 2027-03-10 | 1 Syawal 1448 | off 2027-03-10 2027-03-11 2027-03-13 | forbidden | tentative',
      'syawalFast | 2027-03-11 | 2 Syawal 1448 | recommended | tentative',
      'arafah | 2027-05-16 | 9 Zulhijjah 1448 | recommended | tentative',
      'aidiladha | 2027-05-17 | 10 Zulhijjah 1448 | off 2027-05-17 | forbidden | tentative',
      'tasyriq | 2027-05-18..2027-05-20 | 11 Zulhijjah 1448 | forbidden | tentative',
      'istiwa | 2027-05-28 | 21 Zulhijjah 1448',
      'schoolHoliday | 2027-05-30..2027-06-07 | 23 Zulhijjah 1448',
      'armedForcesDay | 2027-05-31 | 24 Zulhijjah 1448 | off 2027-05-31',
      'hijriNewYear | 2027-06-06 | 1 Muharram 1449 | off 2027-06-07',
      'tasua | 2027-06-14 | 9 Muharram 1449 | recommended',
      'asyura | 2027-06-15 | 10 Muharram 1449 | recommended',
      'sultanBirthday | 2027-07-15 | 10 Safar 1449 | off 2027-07-15',
      'istiwa | 2027-07-16 | 11 Safar 1449',
      'schoolHoliday | 2027-08-08..2027-08-22 | 5 Rabiulawal 1449',
      'maulud | 2027-08-15 | 12 Rabiulawal 1449 | off 2027-08-16',
      'schoolHoliday | 2027-12-01..2027-12-31 | 2 Rejab 1449',
      'christmas | 2027-12-25 | 26 Rejab 1449 | off 2027-12-25',
      'israMikraj | 2027-12-26 | 27 Rejab 1449 | off 2027-12-27',
    ])
  })

  it('numbers the anniversaries and the Hijri year', () => {
    const list = importantDates(months(), YEAR)
    const count = (id: string) => list.find((date) => date.id === id)!.count
    expect(count('nationalDay')).toBe(43)
    expect(count('sultanBirthday')).toBe(81)
    expect(count('hijriNewYear')).toBe(1449)
  })

  it('moves everything in Ramadan with a sighting, and confirms it', () => {
    const list = importantDates(months({ 9: false }), YEAR)
    const find = (id: string) => list.find((date) => date.id === id)!
    expect(find('ramadan')).toMatchObject({
      start: '2027-02-09',
      end: '2027-03-09',
      tentative: false,
    })
    expect(find('nuzulQuran').start).toBe('2027-02-25')
    expect(find('aidilfitri')).toMatchObject({ start: '2027-03-10', tentative: true })
  })

  it('gives a holiday displaced by a moved one its own day', () => {
    // 1 Syawal on Thursday: Thursday, Saturday, then Monday for the Friday.
    const list = importantDates(months({ 9: false, 10: false }), YEAR)
    expect(list.find((date) => date.id === 'aidilfitri')!.daysOff).toEqual([
      '2027-03-11',
      '2027-03-13',
      '2027-03-15',
    ])
  })

  it('stops being tentative once the month has started', () => {
    const list = importantDates(months(), { ...YEAR, today: '2027-02-20' })
    expect(list.find((date) => date.id === 'nuzulQuran')!.tentative).toBe(false)
  })
})

describe('nextImportantDate', () => {
  const list = importantDates(months(), YEAR)
  it('is today or the first after it, never a school holiday', () => {
    expect(nextImportantDate(list, '2027-01-01')?.id).toBe('newYear')
    expect(nextImportantDate(list, '2027-01-02')?.id).toBe('israMikraj')
    expect(nextImportantDate(list, '2027-11-30')?.id).toBe('christmas')
    expect(nextImportantDate(list, '2027-12-27')).toBeNull()
  })
})

describe('ramadanCountdown', () => {
  it('opens three months before and closes when Ramadan starts', () => {
    expect(ramadanCountdown(months(), '2026-11-07')).toBeNull()
    expect(ramadanCountdown(months(), '2026-11-08')).toEqual({ days: 92, tentative: true })
    expect(ramadanCountdown(months(), '2026-12-27')?.days).toBe(43)
    expect(ramadanCountdown(months(), '2027-02-07')?.days).toBe(1)
    expect(ramadanCountdown(months(), '2027-02-08')).toBeNull()
  })

  it('follows the recorded sighting', () => {
    const answered = (moonSeen: boolean) =>
      months().map((month) => (month.month === 9 ? { ...month, moonSeen } : month))
    const start = applySightings(answered(false)).find(({ month }) => month === 9)!.start
    expect(start).toBe('2027-02-09')
    expect(ramadanCountdown(answered(false), '2027-02-08')).toEqual({
      days: 1,
      tentative: false,
    })
  })
})
