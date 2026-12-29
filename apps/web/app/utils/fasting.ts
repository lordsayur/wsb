// specs/fasting/spec.md — display shapes shared by the fasting components.
import {
  formatNumber,
  rangeDates,
  type FastState,
  type PrayerName,
  type RepaymentStatus,
  type YearBalance,
} from '@wsb/core'
import type { ChartSeries } from '~/composables/usePrayerChart'

export type { FastState, YearBalance }

export interface RepaymentItem {
  date: string
  year: number
  status: RepaymentStatus
}

export interface RamadanDay {
  date: string
  day: number
  state: FastState | null
}

export type FastingMark = RepaymentStatus | FastState | 'ramadan'

/** Subuh and Maghrib over the days left to repay in, on one joined axis. */
export interface FastingTimesChart {
  /** Each line, with today's time and the first of Ramadan's; empty if unknown. */
  lines: { prayer: PrayerName; label: string; today: string; ramadan: string }[]
  series: ChartSeries[]
  axis: { min: number; max: number; step: number }
  yTicks: { value: number; label: string }[]
  /** Where the hours in between are left out. */
  gap: { from: number; to: number }
}

export const MARK_ICONS: Readonly<Record<FastingMark, string>> = {
  planned: 'lucide:clock',
  due: 'lucide:clock',
  done: 'lucide:check',
  fasted: 'lucide:check',
  missed: 'lucide:x',
  blocked: 'lucide:x',
  ramadan: 'lucide:moon',
}

export interface FastingCell {
  date: string
  text: string
  /** The same day in the other calendar, in small. */
  sub?: string
  /** The full date and state, for assistive tech. */
  label: string
  mark: FastingMark | null
  disabled: boolean
}

/** A year without the grouping mark a plain number takes. */
function formatYear(year: number, locale: string): string {
  return formatNumber(year, locale).replace(/[^\p{Nd}]/gu, '')
}

/** A Ramadan's year in both calendars: "1447 (2026)", "1419 (1998/1999)". */
export function ramadanYearText(
  year: number,
  [first, last]: readonly [number, number],
  locale: string,
): string {
  const masihi = [...new Set([first, last])].map((item) => formatYear(item, locale))
  return `${formatYear(year, locale)} (${masihi.join('/')})`
}

/** Empty cells before a date in a week that starts on Monday. */
export function leadingBlanks(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** Any Monday-first week, to name the weekdays from. */
export const WEEK_SAMPLE = rangeDates('2024-01-01', '2024-01-07')
