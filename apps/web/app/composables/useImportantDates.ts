// specs/web/spec.md — important dates glue for the page and Home: cached Hijri
// months first, then a refresh. Plain `fetch`, so neither pulls in `supabase-js`.
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  bruneiNow,
  importantDates,
  nextImportantDate,
  ramadanCountdown,
  type HijriMonth,
  type TimeFormat,
} from '@wsb/core'
import { fetchHijriMonths, toHijriMonthRows, toHijriMonths } from '@wsb/data/hijri'
import {
  groupByMonth,
  matchesFilter,
  toNextDate,
  toRamadanNote,
  toThisMonth,
  type DateFilter,
} from '~/utils/importantDates'

const CACHE_KEY = 'wsb.hijriMonths.v1'

function readCache(): HijriMonth[] {
  try {
    return toHijriMonths(JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

function writeCache(months: readonly HijriMonth[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(toHijriMonthRows(months)))
  } catch {
    // Best effort: without storage the page simply reads again next time.
  }
}

export function useImportantDates(
  filter: () => DateFilter,
  timeFormat: () => TimeFormat,
) {
  const { t, locale } = useI18n()
  const { supabaseUrl: url, supabaseAnonKey: anonKey } = useRuntimeConfig().public
  const months = ref<HijriMonth[]>([])
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')
  const stale = ref(false)
  const today = ref(bruneiNow().date)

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

  async function load() {
    today.value = bruneiNow().date
    if (months.value.length === 0) {
      months.value = readCache()
      state.value = months.value.length ? 'ready' : 'loading'
    }
    try {
      if (!url || !anonKey) throw new Error('Supabase is not configured')
      months.value = await fetchHijriMonths({ url, anonKey })
      writeCache(months.value)
      stale.value = false
      state.value = 'ready'
    } catch {
      stale.value = months.value.length > 0
      if (!stale.value) state.value = 'unavailable'
    }
  }

  // After mount, so the server's markup and the first client render agree.
  onMounted(load)

  return { state, stale, next, upcoming, earlier, thisMonth, ramadanNote, load }
}
