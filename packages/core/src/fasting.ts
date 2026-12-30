// specs/fasting/spec.md — missed Ramadan fasts and the days that repay them.
// Pure rules: the shell passes in today, the Hijri months and the stored log.
import { daysBetween, hijriDateOf, parseHijriDate, type HijriDay, type HijriMonth } from './calendar.ts'
import { shiftDate } from './index.ts'
import type { PersonalData } from './personalData.ts'

const RAMADAN = 9
/** The most fasts one Ramadan can hold. */
export const RAMADAN_DAYS = 30
/** From this Ramadan on the dates missed can be marked; before it, only a number. */
export const FIRST_DATED_YEAR = 1448

export type FastState = 'fasted' | 'missed'

export interface FastingYear {
  year: number
  /** Missed days entered as a number, with no date. */
  undated: number
  /** Logged days of that Ramadan, by ISO date. */
  days: Record<string, FastState>
  /** The reader put it away; it only counts while nothing is owed. */
  archived?: boolean
}

export interface Repayment {
  date: string
  /** The Hijri year whose Ramadan it repays. */
  year: number
  /** Confirmed as fasted; until then it is only planned. */
  done: boolean
}

export interface FastingLog {
  years: FastingYear[]
  repayments: Repayment[]
}

export const EMPTY_FASTING_LOG: FastingLog = { years: [], repayments: [] }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isYear = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) < 10_000
const isDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  ISO_DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
const listOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === 'object' && item !== null)
    : []

/** Reads a stored log; whatever does not read as valid is dropped. */
export function parseFastingLog(value: unknown): FastingLog {
  const input = (value ?? {}) as Partial<Record<keyof FastingLog, unknown>>
  const years = new Map<number, FastingYear>()
  for (const { year, undated, days, archived } of listOf(input.years)) {
    if (!isYear(year) || years.has(year)) continue
    years.set(year, {
      year,
      undated: Number.isInteger(undated)
        ? Math.min(RAMADAN_DAYS, Math.max(0, undated as number))
        : 0,
      days: Object.fromEntries(
        Object.entries((days ?? {}) as Record<string, unknown>).filter(
          (entry): entry is [string, FastState] =>
            isDate(entry[0]) && (entry[1] === 'fasted' || entry[1] === 'missed'),
        ),
      ),
      ...(archived === true ? { archived } : {}),
    })
  }
  const repayments = new Map<string, Repayment>()
  for (const { date, year, done } of listOf(input.repayments)) {
    if (!isDate(date) || !isYear(year) || !years.has(year)) continue
    if (!repayments.has(date)) repayments.set(date, { date, year, done: done === true })
  }
  return { years: [...years.values()], repayments: [...repayments.values()] }
}

/**
 * The log as entries: `year/1447`, `archived/1447`, `day/1448/2027-02-10` and
 * `repayment/2027-01-04`. A day or a repayment brings its year back when only the
 * year was removed on another device.
 */
export const fastingData: PersonalData<FastingLog> = {
  id: 'fasting',
  toValues: (log) =>
    Object.fromEntries([
      ...log.years.flatMap(({ year, undated, days, archived }): [string, unknown][] => [
        [`year/${year}`, undated],
        ...(archived ? [[`archived/${year}`, true] as [string, unknown]] : []),
        ...Object.entries(days).map(([date, state]): [string, unknown] => [
          `day/${year}/${date}`,
          state,
        ]),
      ]),
      ...log.repayments.map(({ date, year, done }): [string, unknown] => [
        `repayment/${date}`,
        { year, done },
      ]),
    ]),
  fromValues: (values) => {
    const years = new Map<number, { year: number; undated: unknown; days: Map<string, unknown>; archived: boolean }>()
    const repayments: unknown[] = []
    const yearOf = (year: number) => {
      const found = years.get(year) ?? { year, undated: 0, days: new Map(), archived: false }
      years.set(year, found)
      return found
    }
    for (const [key, value] of Object.entries(values)) {
      const [kind, first, date] = key.split('/')
      // A number that does not read is left out: as zero it would undo a good one.
      if (kind === 'year') {
        if (Number.isInteger(value)) yearOf(Number(first)).undated = value
      }
      else if (kind === 'day' && date) yearOf(Number(first)).days.set(date, value)
      else if (kind === 'repayment') {
        const { year, done } = (value ?? {}) as Record<string, unknown>
        if (isYear(year)) yearOf(year)
        repayments.push({ date: first, year, done })
      }
    }
    // Last, so that a leftover mark alone does not bring a year back.
    for (const [key, value] of Object.entries(values)) {
      const [kind, first] = key.split('/')
      const entry = kind === 'archived' ? years.get(Number(first)) : undefined
      if (entry) entry.archived = value === true
    }
    return parseFastingLog({
      years: [...years.values()].map((entry) => ({ ...entry, days: Object.fromEntries(entry.days) })),
      repayments,
    })
  },
}

// --- Dates ---

const umalqura = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export interface HijriDayInfo extends HijriDay {
  /** From the Umm al-Qura calendar, so a day either way is possible. */
  estimated: boolean
}

/** The Hijri day of a date: from the months in force, else estimated. */
export function hijriDayOf(months: readonly HijriMonth[], date: string): HijriDayInfo {
  const known = parseHijriDate(hijriDateOf(months, date))
  // The last month known may have 29 days, so its 30th is not certain.
  const open = known?.day === 30 && !months.some((month) => month.start > date)
  if (known && !open) return { ...known, estimated: false }
  const parts = umalqura.formatToParts(new Date(`${date}T00:00:00Z`))
  const pick = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value)
  return { year: pick('year'), month: pick('month'), day: pick('day'), estimated: true }
}

export interface Ramadan {
  year: number
  start: string
  /** The last day; for a month not yet closed, the last it can be. */
  end: string
  estimated: boolean
  /** In the official calendar, but its moon sighting is not recorded yet. */
  tentative: boolean
}

/** The whole of the Ramadan that holds a date. */
function ramadanAround(months: readonly HijriMonth[], date: string): Ramadan {
  const { year, day } = hijriDayOf(months, date)
  const start = shiftDate(date, 1 - day)
  // The 30th is Ramadan's own, or already the first of Syawal.
  const last = shiftDate(start, RAMADAN_DAYS - 1)
  const end = hijriDayOf(months, last).month === RAMADAN ? last : shiftDate(last, -1)
  const { estimated } = hijriDayOf(months, start)
  const known = months.find((item) => item.month === RAMADAN && item.year === year)
  return { year, start, end, estimated, tentative: !estimated && known?.moonSeen == null }
}

/** The Ramadan of a Hijri year. */
function ramadanOf(months: readonly HijriMonth[], year: number): Ramadan {
  // Counted from the middle of Ramadan 1448, so a day or two of drift is harmless.
  return ramadanAround(months, shiftDate('2027-02-22', Math.round((year - 1448) * 354.367)))
}

/** The Masihi years a Hijri year's Ramadan begins and ends in, mostly the same. */
export function ramadanMasihiYears(
  months: readonly HijriMonth[],
  year: number,
): [first: number, last: number] {
  const { start, end } = ramadanOf(months, year)
  return [Number(start.slice(0, 4)), Number(end.slice(0, 4))]
}

/** The latest Ramadan begun, today's included, and the one after it. */
export function ramadans(
  months: readonly HijriMonth[],
  today: string,
): { latest: Ramadan; next: Ramadan } {
  function find(from: string, step: 1 | -1): Ramadan {
    let date = from
    while (hijriDayOf(months, date).month !== RAMADAN) date = shiftDate(date, step)
    return ramadanAround(months, date)
  }
  const latest = find(today, -1)
  return { latest, next: find(shiftDate(latest.start, RAMADAN_DAYS + 10), 1) }
}

/** Whether fasting to repay is possible on a date at all. */
function isFastingDay(months: readonly HijriMonth[], date: string): boolean {
  const { month, day } = hijriDayOf(months, date)
  if (month === RAMADAN) return false
  if (month === 10 && day === 1) return false
  return !(month === 12 && day >= 10 && day <= 13)
}

/** Whether a date may be picked: between two Ramadans, on a day one may fast. */
export function canRepayOn(
  months: readonly HijriMonth[],
  { latest, next }: { latest: Ramadan; next: Ramadan },
  date: string,
): boolean {
  return date > latest.end && date < next.start && isFastingDay(months, date)
}

// --- Balances ---

export interface YearBalance {
  year: number
  missed: number
  /** The part of it marked by date; the rest is only a number. */
  dated: number
  /** The least the missed count may be set to. */
  least: number
  /** Confirmed repayments. */
  done: number
  /** Days not yet confirmed. */
  planned: number
  /** Missed and not repaid, planned days included. */
  left: number
  /** Left, with no day planned yet. */
  toPlan: number
  /** Nothing recorded, so the year may be removed. */
  empty: boolean
  /** Fasts were missed and all are repaid, so the year may be archived. */
  settled: boolean
  /** Put away, and still settled: one that owes again comes back by itself. */
  archived: boolean
}

function balanceOf(
  log: FastingLog,
  months: readonly HijriMonth[],
  entry: FastingYear,
): YearBalance {
  const logged = Object.entries(entry.days).filter(([date, state]) => {
    if (state !== 'missed') return false
    const day = hijriDayOf(months, date)
    return day.estimated || (day.month === RAMADAN && day.year === entry.year)
  }).length
  const own = log.repayments.filter((item) => item.year === entry.year)
  const done = own.filter((item) => item.done).length
  const planned = own.length - done
  const missed = Math.min(RAMADAN_DAYS, logged + entry.undated)
  const left = Math.max(0, missed - done)
  const settled = missed > 0 && left === 0
  return {
    year: entry.year,
    missed,
    dated: Math.min(RAMADAN_DAYS, logged),
    least: Math.min(RAMADAN_DAYS, Math.max(logged, done)),
    done,
    planned,
    left,
    toPlan: Math.max(0, left - planned),
    empty:
      missed === 0 && own.length === 0 && Object.keys(entry.days).length === 0,
    settled,
    archived: settled && entry.archived === true,
  }
}

/** Every year recorded, oldest first, and `including` even with nothing recorded. */
export function yearBalances(
  log: FastingLog,
  months: readonly HijriMonth[],
  including?: number,
): YearBalance[] {
  const years = [...log.years]
  if (including && !years.some((item) => item.year === including)) {
    years.push({ year: including, undated: 0, days: {} })
  }
  return years
    .sort((a, b) => a.year - b.year)
    .map((entry) => balanceOf(log, months, entry))
}

/**
 * The years with a day still to plan, in the order to repay them: the latest
 * Ramadan, due before the next one, then the rest from the oldest.
 */
export function repaymentOrder(
  balances: readonly YearBalance[],
  latestYear: number,
): YearBalance[] {
  const rank = (row: YearBalance) => (row.year === latestYear ? 0 : row.year)
  return balances.filter((row) => row.toPlan > 0).sort((a, b) => rank(a) - rank(b))
}

const balanceFor = (log: FastingLog, months: readonly HijriMonth[], year: number) =>
  yearBalances(log, months).find((item) => item.year === year)

/** Changes one year, adding it when new, then drops the plans it no longer needs. */
function withYear(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
  change: (entry: FastingYear) => FastingYear,
): FastingLog {
  const entry = log.years.find((item) => item.year === year) ?? {
    year,
    undated: 0,
    days: {},
  }
  const next = {
    ...log,
    years: [...log.years.filter((item) => item.year !== year), change(entry)],
  }
  return dropSurplus(next, months, year)
}

function dropSurplus(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
): FastingLog {
  const balance = balanceFor(log, months, year)!
  const surplus = balance.planned - balance.left
  if (surplus <= 0) return log
  const dropped = new Set(
    log.repayments
      .filter((item) => item.year === year && !item.done)
      .map((item) => item.date)
      .sort()
      .slice(-surplus),
  )
  return {
    ...log,
    repayments: log.repayments.filter((item) => !dropped.has(item.date)),
  }
}

/** Drops the plans no year needs, which two merged copies can leave. */
export function dropSurplusPlans(
  log: FastingLog,
  months: readonly HijriMonth[],
): FastingLog {
  return log.years.reduce((next, { year }) => dropSurplus(next, months, year), log)
}

/** Sets a year's missed count; days logged by date keep their own part of it. */
export function setMissed(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
  missed: number,
): FastingLog {
  return withYear(log, months, year, (entry) => {
    const { least } = balanceOf(log, months, entry)
    const logged = balanceOf(log, months, { ...entry, undated: 0 }).missed
    const total = Math.min(RAMADAN_DAYS, Math.max(least, Math.trunc(missed) || 0))
    return { ...entry, undated: total - logged }
  })
}

/** Removes a year with nothing recorded. */
export function removeYear(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
): FastingLog {
  if (!balanceFor(log, months, year)?.empty) return log
  return { ...log, years: log.years.filter((item) => item.year !== year) }
}

/** Puts a repaid year away, or brings it back; its records stay as they are. */
export function setArchived(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
  archived: boolean,
): FastingLog {
  if (archived && !balanceFor(log, months, year)?.settled) return log
  return {
    ...log,
    years: log.years.map((item) => (item.year === year ? { ...item, archived } : item)),
  }
}

/** Logs a day of Ramadan up to today; null clears it. */
export function logDay(
  log: FastingLog,
  months: readonly HijriMonth[],
  date: string,
  state: FastState | null,
  today: string,
): FastingLog {
  const { month, year } = hijriDayOf(months, date)
  if (month !== RAMADAN || date > today) return log
  return withYear(log, months, year, (entry) => {
    const { [date]: _old, ...days } = entry.days
    return { ...entry, days: state ? { ...days, [date]: state } : days }
  })
}

// --- Repayments ---

/** Plans a day for a year, or records a past one as repaid; again removes it. */
export function toggleRepayment(
  log: FastingLog,
  months: readonly HijriMonth[],
  date: string,
  year: number,
  today: string,
): FastingLog {
  if (log.repayments.some((item) => item.date === date)) {
    return { ...log, repayments: log.repayments.filter((item) => item.date !== date) }
  }
  if (!balanceFor(log, months, year)?.toPlan) return log
  if (!canRepayOn(months, ramadans(months, today), date)) return log
  return { ...log, repayments: [...log.repayments, { date, year, done: date < today }] }
}

/** The reader's answer for a planned day: fasted, or not and so free again. */
export function answerRepayment(
  log: FastingLog,
  date: string,
  fasted: boolean,
): FastingLog {
  return {
    ...log,
    repayments: fasted
      ? log.repayments.map((item) => (item.date === date ? { ...item, done: true } : item))
      : log.repayments.filter((item) => item.date !== date),
  }
}

/** `due` waits for an answer; `blocked` fell on a day that cannot be fasted. */
export type RepaymentStatus = 'done' | 'planned' | 'due' | 'blocked'

export function repaymentStatus(
  repayment: Repayment,
  months: readonly HijriMonth[],
  today: string,
): RepaymentStatus {
  if (repayment.done) return 'done'
  if (!isFastingDay(months, repayment.date)) return 'blocked'
  return repayment.date <= today ? 'due' : 'planned'
}

/** How many days ahead a planned day is announced. */
export const UPCOMING_DAYS = 3

/** The days planned from tomorrow on that are close, soonest first. */
export function upcomingRepayments(
  log: FastingLog,
  months: readonly HijriMonth[],
  today: string,
): Repayment[] {
  const last = shiftDate(today, UPCOMING_DAYS)
  return log.repayments
    .filter(
      (item) =>
        item.date <= last && repaymentStatus(item, months, today) === 'planned',
    )
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * The days of a year's Ramadan in order, with what was logged. Empty when its
 * dates cannot be marked: before the first dated year, before it begins, or once
 * it is over and its dates are only estimated.
 */
export function ramadanDays(
  log: FastingLog,
  months: readonly HijriMonth[],
  year: number,
  today: string,
): { date: string; day: number; state: FastState | null }[] {
  if (year < FIRST_DATED_YEAR) return []
  const ramadan = ramadanOf(months, year)
  if (ramadan.start > today || (ramadan.estimated && ramadan.end < today)) return []
  const days = log.years.find((item) => item.year === year)?.days ?? {}
  return Array.from({ length: daysBetween(ramadan.start, ramadan.end) + 1 }, (_, index) => {
    const date = shiftDate(ramadan.start, index)
    return { date, day: index + 1, state: days[date] ?? null }
  })
}
