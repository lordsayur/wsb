// specs/web/spec.md — monthly view: reads a month through the port and formats
// display-ready rows. Core computes; the shell renders.
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  DEFAULT_TIME_FORMAT,
  PRAYER_ORDER,
  adjustForDistrict,
  bruneiNow,
  formatDayNumber,
  formatHijriParts,
  formatHijriSpan,
  formatMonth,
  formatTime,
  formatWeekday,
  monthOf,
  prayerProgress,
  shiftMonth,
  type District,
  type PrayerEntry,
  type TimeFormat,
} from '@wsb/core'
import { getPrayerRepository } from './usePrayerTimes'
import { useDelayedFlag } from '~/utils/delayedFlag'

export interface MonthRow {
  prayer: string
  label: string
  time: string
  current: boolean
}

export interface MonthDayRow {
  date: string
  day: string
  weekday: string
  /** The Hijri day of the month, in the locale's script. */
  hijriDay: string
  /** The full Hijri date, for the cell's tooltip. */
  hijriFull: string
  today: boolean
  entries: MonthRow[]
}

interface LoadedMonthDay {
  date: string
  entries: PrayerEntry[]
  hijriDate: string
}

export function usePrayerMonth(
  district: () => District,
  locale: () => string,
  timeFormat: () => TimeFormat = () => DEFAULT_TIME_FORMAT,
  active: () => boolean = () => true,
  initialMonth: string | null = null,
) {
  const { t } = useI18n()
  const month = ref(initialMonth ?? monthOf(bruneiNow().date))
  const days = ref<LoadedMonthDay[]>([])
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')
  const stale = ref(false)
  const { flag: refreshing, start: startRefreshing, stop: stopRefreshing } =
    useDelayedFlag()

  const title = computed(() => formatMonth(month.value, locale()))

  const columns = computed(() =>
    PRAYER_ORDER.map((prayer) => ({
      prayer,
      label: t(`prayer.${prayer}`),
    })),
  )

  const rows = computed<MonthDayRow[]>(() =>
    days.value.map((day) => {
      const isToday = day.date === bruneiNow().date
      // specs/core/spec.md — stored rows are Brunei & Muara base times; the
      // selected district is a frontend offset.
      const entries = adjustForDistrict(day.entries, district())
      const progress = prayerProgress(
        entries,
        isToday ? bruneiNow().seconds : -1,
      )
      const hijri = formatHijriParts(day.date, locale(), day.hijriDate)
      return {
        date: day.date,
        day: formatDayNumber(day.date, locale()),
        weekday: formatWeekday(day.date, locale(), 'short'),
        hijriDay: hijri.day,
        hijriFull: `${hijri.day} ${hijri.month} ${hijri.year}`,
        today: isToday,
        entries: PRAYER_ORDER.map((prayer) => {
          const entry = entries.find((item) => item.prayer === prayer)
          return {
            prayer,
            label: t(`prayer.${prayer}`),
            time: entry
              ? formatTime(entry.minutes, locale(), timeFormat())
              : '—',
            current: isToday && progress.current === prayer,
          }
        }),
      }
    }),
  )

  /** The Hijri months the shown month covers, e.g. `Rejab – Syaaban 1448`. */
  const hijriSpan = computed(() =>
    formatHijriSpan(
      days.value.map((day) =>
        formatHijriParts(day.date, locale(), day.hijriDate),
      ),
    ),
  )

  /** specs/web/spec.md — paint the cached month before any network work. */
  function paintFromCache() {
    const peek = getPrayerRepository().peekMonth?.(month.value, district())
    if (peek?.status !== 'ok') return false
    days.value = peek.days
    stale.value = peek.stale
    state.value = 'ready'
    return true
  }

  // The cached month paints after hydration: painting during setup would
  // disagree with the SSR shell and Vue would log a mismatch.
  let mounted = false
  if (import.meta.client) {
    onMounted(() => {
      mounted = true
      paintFromCache()
    })
  }

  async function load() {
    if (!active()) return
    if (!mounted || !paintFromCache()) {
      state.value = 'loading'
      days.value = []
      stale.value = false
    }
    if (state.value === 'ready') startRefreshing()
    const result = await getPrayerRepository().readMonth(
      month.value,
      district(),
    )
    stopRefreshing()
    if (result.status === 'unavailable') {
      if (state.value !== 'ready') {
        state.value = 'unavailable'
        days.value = []
      }
      return
    }
    days.value = result.days
    stale.value = result.stale
    state.value = 'ready'
  }

  function shift(delta: number) {
    month.value = shiftMonth(month.value, delta)
  }

  function setMonth(next: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) return
    month.value = next
  }

  watch([month, district, active], load, { immediate: true })

  async function loadIfActive() {
    if (active()) await load()
  }

  return {
    month,
    title,
    columns,
    rows,
    hijriSpan,
    state,
    refreshing,
    stale,
    shift,
    setMonth,
    reload: loadIfActive,
  }
}
