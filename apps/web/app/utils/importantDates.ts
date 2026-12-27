// specs/web/spec.md — important dates, display-ready. Core decides which dates
// there are and what they mean; this only names and formats them.
import {
  daysBetween,
  formatDate,
  formatDayNumber,
  formatHijriDate,
  formatHijriParts,
  formatMonth,
  formatNumber,
  formatShortDate,
  formatTime,
  formatWeekday,
  monthOf,
  rangeDates,
  type ImportantDate,
  type RamadanCountdown,
  type TimeFormat,
} from '@wsb/core'

export type Translate = (key: string, params?: Record<string, string>) => string

export const DATE_FILTERS = ['all', 'holidays', 'islamic', 'school'] as const
export type DateFilter = (typeof DATE_FILTERS)[number]

export function isDateFilter(value: unknown): value is DateFilter {
  return (DATE_FILTERS as readonly unknown[]).includes(value)
}

export function matchesFilter(date: ImportantDate, filter: DateFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'holidays') return date.daysOff.length > 0
  return date.group === filter
}

export interface DateTag {
  id: 'holiday' | 'recommended' | 'forbidden' | 'school' | 'tentative'
  label: string
}

export interface DateItem {
  key: string
  /** ISO start, for `<time>`. */
  date: string
  day: string
  weekday: string
  name: string
  /** "8 Feb – 9 Mar"; empty for a single day. */
  range: string
  hijri: string
  about: string
  /** Names the days off when they are not simply the date itself. */
  daysOff: string
  tags: DateTag[]
  /** Already over, where the list shows that. */
  past?: boolean
}

export interface DateMonth {
  month: string
  title: string
  items: DateItem[]
}

export interface NextDate {
  name: string
  when: string
  date: string
  hijri: string
  tentative: string
}

export interface DateFormat {
  t: Translate
  locale: string
  timeFormat: TimeFormat
}

const ABOUT = new Set<ImportantDate['id']>([
  'nationalDay',
  'sultanBirthday',
  'nuzulQuran',
  'israMikraj',
  'syawalFast',
  'istiwa',
])

function dateName(date: ImportantDate, { t, locale }: DateFormat): string {
  return t(`dates.name.${date.id}`, {
    year: formatHijriParts(date.start, locale, date.hijriDate).year,
  })
}

function shortDay(date: string, locale: string): string {
  return `${formatWeekday(date, locale, 'short')} ${formatShortDate(date, locale)}`
}

export function toDateItem(date: ImportantDate, format: DateFormat): DateItem {
  const { t, locale, timeFormat } = format
  const { start, end, daysOff } = date
  const tags: DateTag['id'][] = []
  if (daysOff.length) tags.push('holiday')
  if (date.group === 'school') tags.push('school')
  if (date.fasting) tags.push(date.fasting)
  if (date.tentative) tags.push('tentative')
  const plain = rangeDates(start, end).join() === daysOff.join()
  return {
    key: `${date.id}-${start}`,
    date: start,
    day: formatDayNumber(start, locale),
    weekday: formatWeekday(start, locale, 'short'),
    name: dateName(date, format),
    range:
      start === end
        ? ''
        : `${formatShortDate(start, locale)} – ${formatShortDate(end, locale)}`,
    hijri: formatHijriDate(start, locale, date.hijriDate),
    about: ABOUT.has(date.id)
      ? t(`dates.about.${date.id}`, {
          count: date.count === null ? '' : formatNumber(date.count, locale),
          time:
            date.minutes === null ? '' : formatTime(date.minutes, locale, timeFormat),
        })
      : '',
    daysOff:
      daysOff.length && !plain
        ? t('dates.daysOff', {
            dates: daysOff.map((day) => shortDay(day, locale)).join(', '),
          })
        : '',
    tags: tags.map((id) => ({ id, label: t(`dates.tag.${id}`) })),
  }
}

/** The dates grouped by the Gregorian month they start in, in list order. */
export function groupByMonth(
  dates: readonly ImportantDate[],
  format: DateFormat,
): DateMonth[] {
  const months: DateMonth[] = []
  for (const date of dates) {
    const month = monthOf(date.start)
    if (months.at(-1)?.month !== month) {
      months.push({ month, title: formatMonth(month, format.locale), items: [] })
    }
    months.at(-1)!.items.push(toDateItem(date, format))
  }
  return months
}

/** Every date that touches today's month, the ones already over marked. */
export function toThisMonth(
  dates: readonly ImportantDate[],
  today: string,
  format: DateFormat,
): DateMonth {
  const month = monthOf(today)
  return {
    month,
    title: formatMonth(month, format.locale),
    items: dates
      .filter((date) => monthOf(date.start) <= month && monthOf(date.end) >= month)
      .map((date) => ({
        ...toDateItem(date, format),
        // Not over until its last day off is.
        past: [date.end, ...date.daysOff].every((day) => day < today),
      })),
  }
}

/** "43 days to Ramadan"; empty without a countdown. */
export function toRamadanNote(
  countdown: RamadanCountdown | null,
  { t, locale }: DateFormat,
): string {
  if (!countdown) return ''
  if (countdown.days > 1) {
    return t('dates.ramadan.inDays', { count: formatNumber(countdown.days, locale) })
  }
  return t(`dates.ramadan.${countdown.tentative ? 'maybeTomorrow' : 'tomorrow'}`)
}

export function toNextDate(
  date: ImportantDate,
  today: string,
  format: DateFormat,
): NextDate {
  const { t, locale } = format
  const days = daysBetween(today, date.start)
  return {
    name: dateName(date, format),
    when:
      days === 0
        ? t('dates.today')
        : days === 1
          ? t('dates.tomorrow')
          : t('dates.inDays', { count: formatNumber(days, locale) }),
    date: `${formatWeekday(date.start, locale)}, ${formatDate(date.start, locale)}`,
    hijri: formatHijriDate(date.start, locale, date.hijriDate),
    tentative: date.tentative ? t('dates.tag.tentative') : '',
  }
}
