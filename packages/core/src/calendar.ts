// specs/core/spec.md — Hijri months, moon sighting and important dates.
// Pure rules: the months come from the Data port, names and tags are the shell's.
import { monthOf, rangeDates, shiftDate, shiftMonth } from './index.ts'

/** Hijri month names as MORA writes them; index 0 is Muharram. */
export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabiulawal',
  'Rabiulakhir',
  'Jamadilawal',
  'Jamadilakhir',
  'Rejab',
  'Syaaban',
  'Ramadan',
  'Syawal',
  'Zulkaedah',
  'Zulhijjah',
] as const

const RAMADAN = 9
const SYAWAL = 10
const ZULHIJJAH = 12

/** Months whose start waits for the official moon-sighting announcement. */
export const SIGHTED_MONTHS: readonly number[] = [RAMADAN, SYAWAL, ZULHIJJAH]

export interface HijriMonth {
  year: number
  /** 1 (Muharram) to 12 (Zulhijjah). */
  month: number
  /** First day in the printed Taqwim. */
  published: string
  /** First day in force, after any moon sighting. */
  start: string
  /** The recorded sighting on the 29th of the month before; null until then. */
  moonSeen: boolean | null
}

export interface HijriDay {
  year: number
  month: number
  day: number
}

const monthIndex = (value: { year: number; month: number }) =>
  value.year * 12 + value.month

/** Days from one ISO date to another; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  )
}

/**
 * Works out every month's start from the published ones and the recorded
 * sightings. It never reads `start`, so clearing or reversing an answer gives
 * back exactly the calendar there was before it.
 */
export function applySightings(months: readonly HijriMonth[]): HijriMonth[] {
  const sorted = [...months].sort((a, b) => monthIndex(a) - monthIndex(b))
  const result: HijriMonth[] = []
  for (const month of sorted) {
    const previous = result.at(-1)
    let start = month.published
    if (previous && monthIndex(month) === monthIndex(previous) + 1) {
      const seen = shiftDate(previous.start, 29)
      const unseen = shiftDate(previous.start, 30)
      if (month.moonSeen !== null) start = month.moonSeen ? seen : unseen
      else if (start < seen) start = seen
      else if (start > unseen) start = unseen
    }
    result.push({ ...month, start })
  }
  return result
}

/** The evening the month's crescent is looked for: the 29th of the one before. */
export function sightingDate(
  months: readonly HijriMonth[],
  target: { year: number; month: number },
): string | null {
  const previous = months.find(
    (month) => monthIndex(month) === monthIndex(target) - 1,
  )
  return previous ? shiftDate(previous.start, 28) : null
}

/** The MABIMS criterion, at sunset: both at least this, in degrees. */
export const MIN_ALTITUDE = 3
export const MIN_ELONGATION = 6.4

/** The crescent is announced this many days before the evening it is looked for. */
export const MOON_WATCH_DAYS = 7

export interface MoonWatch {
  month: HijriMonth
  /** The evening its crescent is looked for. */
  evening: string
  /** Days left to that evening: 0 on it, negative once it is over. */
  days: number
}

/** specs/moon-sighting/spec.md — the month whose crescent is near, until it starts. */
export function moonWatch(
  hijriMonths: readonly HijriMonth[],
  today: string,
): MoonWatch | null {
  const months = applySightings(hijriMonths)
  const month = months.find(({ start }) => start > today)
  const evening = month && sightingDate(months, month)
  if (!month || !evening) return null
  const days = daysBetween(today, evening)
  return days <= MOON_WATCH_DAYS ? { month, evening, days } : null
}

/** Spellings MORA has used that differ from `HIJRI_MONTHS`. */
const MONTH_ALIASES: Readonly<Record<string, number>> = {
  muharam: 1,
  ramadhan: RAMADAN,
  zulhijah: ZULHIJJAH,
}

/** "1 Ramadan 1448 H" → its parts; null for anything that does not read as one. */
export function parseHijriDate(text: string): HijriDay | null {
  const match = /^(\d{1,2}) ([A-Za-z]+) (\d{4})(?: ?H)?$/.exec(text.trim())
  if (!match) return null
  const name = match[2]!.toLowerCase()
  const month =
    MONTH_ALIASES[name] ??
    HIJRI_MONTHS.findIndex((item) => item.toLowerCase() === name) + 1
  const day = Number(match[1])
  if (month === 0 || day < 1 || day > 30) return null
  return { year: Number(match[3]), month, day }
}

/** The month's name and year as stored beside a prayer date. */
export function hijriMonthLabel(month: { year: number; month: number }): string {
  return `${HIJRI_MONTHS[month.month - 1]} ${month.year} H`
}

/** A Gregorian date in the stored Hijri form; empty outside the known months. */
export function hijriDateOf(months: readonly HijriMonth[], date: string): string {
  const month = months
    .filter((item) => item.start <= date)
    .sort((a, b) => a.start.localeCompare(b.start))
    .at(-1)
  if (!month) return ''
  const day = daysBetween(month.start, date) + 1
  return day <= 30 ? `${day} ${hijriMonthLabel(month)}` : ''
}

export type ImportantDateId =
  | 'newYear'
  | 'chineseNewYear'
  | 'nationalDay'
  | 'armedForcesDay'
  | 'sultanBirthday'
  | 'christmas'
  | 'hijriNewYear'
  | 'tasua'
  | 'asyura'
  | 'maulud'
  | 'israMikraj'
  | 'nisfuSyaaban'
  | 'ramadan'
  | 'nuzulQuran'
  | 'aidilfitri'
  | 'syawalFast'
  | 'arafah'
  | 'aidiladha'
  | 'tasyriq'
  | 'istiwa'
  | 'schoolHoliday'

export type ImportantDateGroup = 'islamic' | 'national' | 'school'

export interface ImportantDate {
  id: ImportantDateId
  group: ImportantDateGroup
  start: string
  /** Last day, the same as `start` for a single day. */
  end: string
  /** The Hijri date `start` falls on, in the stored form. */
  hijriDate: string
  /** The days off work, replacements for Friday and Sunday included. */
  daysOff: string[]
  /** Whether fasting is recommended or forbidden on these days. */
  fasting: 'recommended' | 'forbidden' | null
  /** Its month still waits for the moon-sighting announcement. */
  tentative: boolean
  /** Which anniversary, or which Hijri year, this is; null when not numbered. */
  count: number | null
  /** Minutes from midnight in Brunei, for a moment rather than a day. */
  minutes: number | null
}

type Rule = Pick<ImportantDate, 'id'> & {
  holidays?: number
  days?: number
  fasting?: ImportantDate['fasting']
}

const HIJRI_RULES: readonly (Rule & { month: number; day: number })[] = [
  { id: 'hijriNewYear', month: 1, day: 1, holidays: 1 },
  { id: 'tasua', month: 1, day: 9, fasting: 'recommended' },
  { id: 'asyura', month: 1, day: 10, fasting: 'recommended' },
  { id: 'maulud', month: 3, day: 12, holidays: 1 },
  { id: 'israMikraj', month: 7, day: 27, holidays: 1 },
  { id: 'nisfuSyaaban', month: 8, day: 15 },
  { id: 'ramadan', month: RAMADAN, day: 1, holidays: 1 },
  { id: 'nuzulQuran', month: RAMADAN, day: 17, holidays: 1 },
  { id: 'aidilfitri', month: SYAWAL, day: 1, holidays: 3, fasting: 'forbidden' },
  { id: 'syawalFast', month: SYAWAL, day: 2, fasting: 'recommended' },
  { id: 'arafah', month: ZULHIJJAH, day: 9, fasting: 'recommended' },
  { id: 'aidiladha', month: ZULHIJJAH, day: 10, holidays: 1, fasting: 'forbidden' },
  { id: 'tasyriq', month: ZULHIJJAH, day: 11, days: 3, fasting: 'forbidden' },
]

const GREGORIAN_RULES: readonly (Rule & { date: string; since?: number })[] = [
  { id: 'newYear', date: '01-01', holidays: 1 },
  { id: 'nationalDay', date: '02-23', holidays: 1, since: 1984 },
  { id: 'armedForcesDay', date: '05-31', holidays: 1 },
  { id: 'sultanBirthday', date: '07-15', holidays: 1, since: 1946 },
  { id: 'christmas', date: '12-25', holidays: 1 },
]

/**
 * Dates only the printed Taqwim gives. Chinese New Year is here because the
 * platform's Chinese calendar puts 2027's a day late.
 * ponytail: one entry per year by hand; a stored table if anyone but a developer
 * ever has to add one.
 */
const TAQWIM: Readonly<
  Record<
    number,
    {
      chineseNewYear: string
      school: readonly (readonly [start: string, end: string])[]
      istiwa: readonly (readonly [date: string, minutes: number])[]
    }
  >
> = {
  2027: {
    chineseNewYear: '2027-02-06',
    school: [
      ['2027-02-25', '2027-03-14'],
      ['2027-05-30', '2027-06-07'],
      ['2027-08-08', '2027-08-22'],
      ['2027-12-01', '2027-12-31'],
    ],
    istiwa: [
      ['2027-05-28', 17 * 60 + 16],
      ['2027-07-16', 17 * 60 + 28],
    ],
  },
}

/** Brunei rests on Friday and Sunday. */
function isRestDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 || day === 5
}

/**
 * The important dates that touch `from`..`to`, soonest first. `today` only
 * decides whether an unconfirmed month is still tentative.
 */
export function importantDates(
  hijriMonths: readonly HijriMonth[],
  { from, to, today }: { from: string; to: string; today: string },
): ImportantDate[] {
  const months = applySightings(hijriMonths)
  const dates: (ImportantDate & { holidays: number })[] = []

  function add(
    group: ImportantDateGroup,
    rule: Rule,
    start: string,
    extra: Partial<ImportantDate> = {},
  ) {
    dates.push({
      id: rule.id,
      group,
      start,
      end: shiftDate(start, (rule.days ?? 1) - 1),
      hijriDate: hijriDateOf(months, start),
      daysOff: [],
      fasting: rule.fasting ?? null,
      tentative: false,
      count: null,
      minutes: null,
      ...extra,
      holidays: rule.holidays ?? 0,
    })
  }

  months.forEach((month, index) => {
    const tentative =
      SIGHTED_MONTHS.includes(month.month) &&
      month.moonSeen === null &&
      month.start > today
    for (const rule of HIJRI_RULES) {
      if (rule.month !== month.month) continue
      const next = months[index + 1]
      add('islamic', rule, shiftDate(month.start, rule.day - 1), {
        tentative,
        ...(rule.id === 'hijriNewYear' ? { count: month.year } : {}),
        ...(rule.id === 'ramadan'
          ? { end: next ? shiftDate(next.start, -1) : shiftDate(month.start, 29) }
          : {}),
      })
    }
  })

  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    for (const rule of GREGORIAN_RULES) {
      add('national', rule, `${year}-${rule.date}`, {
        count: rule.since ? year - rule.since : null,
      })
    }
    const taqwim = TAQWIM[year]
    if (!taqwim) continue
    add('national', { id: 'chineseNewYear', holidays: 1 }, taqwim.chineseNewYear)
    for (const [start, end] of taqwim.school) {
      add('school', { id: 'schoolHoliday' }, start, { end })
    }
    for (const [date, minutes] of taqwim.istiwa) {
      add('islamic', { id: 'istiwa' }, date, { minutes })
    }
  }

  dates.sort((a, b) => a.start.localeCompare(b.start))

  // Replacement days are settled over the whole list, so a replacement never
  // lands on another holiday.
  const holidayDays = (date: (typeof dates)[number]) =>
    date.holidays
      ? rangeDates(date.start, shiftDate(date.start, date.holidays - 1))
      : []
  const taken = new Set(dates.flatMap(holidayDays))
  for (const date of dates) {
    date.daysOff = holidayDays(date).map((day) => {
      if (!isRestDay(day)) return day
      let replacement = shiftDate(day, 1)
      while (isRestDay(replacement) || taken.has(replacement)) {
        replacement = shiftDate(replacement, 1)
      }
      taken.add(replacement)
      return replacement
    })
    date.daysOff.sort()
  }

  return dates
    .filter((date) => date.end >= from && date.start <= to)
    .map(({ holidays: _holidays, ...date }) => date)
}

/** The first date that starts today or later; school holidays never lead. */
export function nextImportantDate(
  dates: readonly ImportantDate[],
  today: string,
): ImportantDate | null {
  return (
    dates.find((date) => date.group !== 'school' && date.start >= today) ?? null
  )
}

/** The countdown to Ramadan opens this many months before it. */
const RAMADAN_COUNTDOWN_MONTHS = 3

export interface RamadanCountdown {
  /** Days left, 1 on the eve. */
  days: number
  /** Whether the moon is still to be sighted. */
  tentative: boolean
}

/** The countdown to the next Ramadan, or null while it is further off. */
export function ramadanCountdown(
  hijriMonths: readonly HijriMonth[],
  today: string,
): RamadanCountdown | null {
  const next = applySightings(hijriMonths).find(
    ({ month, start }) => month === RAMADAN && start > today,
  )
  if (!next) return null
  // ISO text compares by date, so a day the month lacks (30 February) is harmless.
  const opens = `${shiftMonth(monthOf(next.start), -RAMADAN_COUNTDOWN_MONTHS)}${next.start.slice(7)}`
  if (today < opens) return null
  return { days: daysBetween(today, next.start), tentative: next.moonSeen === null }
}
