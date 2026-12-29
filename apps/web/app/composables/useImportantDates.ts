// specs/web/spec.md — important dates glue for the page and Home.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  importantDates,
  nextImportantDate,
  ramadanCountdown,
  type TimeFormat,
} from '@wsb/core'
import { useHijriMonths } from '~/composables/useHijriMonths'
import {
  groupByMonth,
  matchesFilter,
  toNextDate,
  toRamadanNote,
  toThisMonth,
  type DateFilter,
} from '~/utils/importantDates'

export function useImportantDates(
  filter: () => DateFilter,
  timeFormat: () => TimeFormat,
) {
  const { t, locale } = useI18n()
  const { months, state, stale, today, load } = useHijriMonths()

  const format = computed(() => ({
    t: (key: string, params?: Record<string, string>) => t(key, params ?? {}),
    locale: locale.value,
    timeFormat: timeFormat(),
  }))

  const all = computed(() => {
    const starts = months.value.map((month) => month.start).sort()
    const first = starts[0]
    const last = starts.at(-1)
    if (!first || !last) return []
    // Only where the Hijri calendar is known, so no year shows half its dates.
    const newYear = `${today.value.slice(0, 4)}-01-01`
    return importantDates(months.value, {
      from: first > newYear ? first : newYear,
      to: `${last.slice(0, 4)}-12-31`,
      today: today.value,
    })
  })

  const next = computed(() => {
    const date = nextImportantDate(all.value, today.value)
    return date ? toNextDate(date, today.value, format.value) : null
  })
  const shown = computed(() => all.value.filter((date) => matchesFilter(date, filter())))
  const upcoming = computed(() =>
    groupByMonth(shown.value.filter((date) => date.end >= today.value), format.value),
  )
  const thisMonth = computed(() => toThisMonth(all.value, today.value, format.value))
  const ramadanNote = computed(() =>
    toRamadanNote(ramadanCountdown(months.value, today.value), format.value),
  )
  const earlier = computed(() =>
    groupByMonth(shown.value.filter((date) => date.end < today.value), format.value),
  )

  return {
    months,
    today,
    state,
    stale,
    next,
    upcoming,
    earlier,
    thisMonth,
    ramadanNote,
    load,
  }
}
