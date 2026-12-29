// specs/web/spec.md — Subuh and Maghrib from this month to the end of the next
// Ramadan, display-ready on one chart. Core computes; the shell renders.
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  adjustForDistrict,
  formatShortDate,
  formatTime,
  monthOf,
  rangeDates,
  type District,
  type PrayerName,
  type Ramadan,
  type TimeFormat,
} from '@wsb/core'
import { joinedAxis, sampleIndices } from '~/utils/chart'
import type { FastingTimesChart } from '~/utils/fasting'
import { getPrayerRepository } from './usePrayerTimes'

const FAST_BOUNDS = ['maghrib', 'subuh'] as const satisfies readonly PrayerName[]

export function useFastingTimes(
  district: () => District,
  timeFormat: () => TimeFormat,
  today: () => string,
  ramadan: () => Ramadan,
  active: () => boolean,
) {
  const { t, locale } = useI18n()
  const found = ref(new Map<string, Partial<Record<PrayerName, number>>>())
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')
  const stale = ref(false)
  const dates = computed(() => rangeDates(`${monthOf(today())}-01`, ramadan().end))
  const months = computed(() => [...new Set(dates.value.map(monthOf))])
  let request = 0

  async function load() {
    if (!active()) return
    const id = ++request
    const base = district()
    const results = await Promise.all(
      months.value.map((month) => getPrayerRepository().readMonth(month, base)),
    )
    if (id !== request) return
    const next: typeof found.value = new Map()
    for (const result of results) {
      if (result.status !== 'ok') continue
      for (const day of result.days) {
        // specs/core/spec.md — stored rows are base times; the district is an offset.
        const entries = adjustForDistrict(day.entries, base)
        next.set(day.date, Object.fromEntries(entries.map((e) => [e.prayer, e.minutes])))
      }
    }
    found.value = next
    stale.value = results.some((result) => result.status === 'ok' && result.stale)
    state.value = next.size ? 'ready' : 'unavailable'
  }

  // The device cache is not there on the server, so nothing loads before mount.
  onMounted(() => {
    watch(
      () => [district(), active(), months.value.join()],
      () => void load(),
      { immediate: true },
    )
  })

  const days = computed(() =>
    dates.value.map((date) => ({
      date,
      label: formatShortDate(date, locale.value),
      entries: found.value.get(date) ?? {},
    })),
  )

  const chart = computed<FastingTimesChart>(() => {
    const time = (minutes: number | null | undefined) =>
      minutes == null ? '' : formatTime(minutes, locale.value, timeFormat())
    const valuesOf = (prayer: PrayerName) =>
      days.value.map((day) => day.entries[prayer] ?? null)
    const known = (prayer: PrayerName) =>
      valuesOf(prayer).filter((value) => value !== null)
    const { axis, skip, gap, ticks } = joinedAxis(known('subuh'), known('maghrib'))
    return {
      lines: FAST_BOUNDS.map((prayer) => ({
        prayer,
        label: t(`prayer.${prayer}`),
        today: time(found.value.get(today())?.[prayer]),
        ramadan: time(found.value.get(ramadan().start)?.[prayer]),
      })),
      series: FAST_BOUNDS.map((prayer) => ({
        prayer,
        label: t(`prayer.${prayer}`),
        times: valuesOf(prayer).map((value) => time(value) || '—'),
        values: valuesOf(prayer).map((value) =>
          value === null || prayer === 'subuh' ? value : value - skip,
        ),
      })),
      axis,
      gap,
      yTicks: ticks.map(({ value, minutes }) => ({ value, label: time(minutes) })),
    }
  })

  const xTicks = computed(() =>
    sampleIndices(days.value.length, 5).map((index) => ({
      index,
      label: days.value[index]!.label,
    })),
  )
  const band = computed(() => ({
    from: dates.value.indexOf(ramadan().start),
    to: dates.value.length - 1,
  }))
  /** The last day with times, when they stop before the range does. */
  const endsOn = computed(() => {
    const last = dates.value.findLast((date) => found.value.has(date))
    return last && last !== dates.value.at(-1) ? last : null
  })

  return { state, stale, days, chart, xTicks, band, endsOn }
}
