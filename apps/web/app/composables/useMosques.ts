// specs/mosques/spec.md — mosques and activities: the device cache first, then a
// refresh. Plain `fetch`, so Home does not pull in `supabase-js`.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { bruneiNow, type ActivityPrayer } from '@wsb/core'
import { fetchMosqueRows, toActivities, toMosques, type MosqueRows } from '@wsb/data/mosques'
import { getPrayerRepository } from '~/composables/usePrayerTimes'
import { useSettings } from '~/composables/useSettings'
import type { MosqueFormat } from '~/utils/mosques'

const CACHE_KEY = 'wsb.mosques.v1'

function readCache(): MosqueRows | null {
  try {
    const value = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as MosqueRows | null
    return Array.isArray(value?.mosques) && Array.isArray(value.activities) ? value : null
  } catch {
    return null
  }
}

function writeCache(rows: MosqueRows) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(rows))
  } catch {
    // Best effort: without storage the page simply reads again next time.
  }
}

/** That day's stored time, if the device has it; only the order depends on it. */
function prayerMinutes(date: string, prayer: ActivityPrayer): number | null {
  const day = getPrayerRepository().peek?.(date, 'bruneiMuara')
  if (day?.status !== 'ok') return null
  return day.entries.find((entry) => entry.prayer === prayer)?.minutes ?? null
}

export function useMosques() {
  const { supabaseUrl: url, supabaseAnonKey: anonKey } = useRuntimeConfig().public
  const { t, locale } = useI18n()
  const { timeFormat } = useSettings()
  const rows = ref<MosqueRows | null>(null)
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')
  const stale = ref(false)
  const now = ref(bruneiNow())
  let clock: ReturnType<typeof setInterval> | undefined

  async function load() {
    if (!rows.value) {
      rows.value = readCache()
      state.value = rows.value ? 'ready' : 'loading'
    }
    try {
      if (!url || !anonKey) throw new Error('Supabase is not configured')
      rows.value = await fetchMosqueRows({ url, anonKey }, now.value.date)
      writeCache(rows.value)
      stale.value = false
      state.value = 'ready'
    } catch {
      stale.value = rows.value !== null
      if (!stale.value) state.value = 'unavailable'
    }
  }

  // After mount, so the server's markup and the first client render agree.
  onMounted(() => {
    void load()
    clock = setInterval(() => {
      const before = now.value.date
      now.value = bruneiNow()
      if (now.value.date !== before) void load()
    }, 30_000)
  })
  onBeforeUnmount(() => clearInterval(clock))

  const mosques = computed(() => toMosques(rows.value?.mosques, url))
  const activities = computed(() => toActivities(rows.value?.activities, url))
  const format = computed<MosqueFormat>(() => ({
    t: (key, params) => t(key, params ?? {}),
    locale: locale.value,
    timeFormat: timeFormat.value,
  }))

  return { mosques, activities, state, stale, now, format, prayerMinutes, load }
}
