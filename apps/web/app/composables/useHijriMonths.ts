// specs/web/spec.md — the Hijri months in force: the device cache first, then a
// refresh. Plain `fetch`, so no page that needs them pulls in `supabase-js`.
import { onMounted, ref } from 'vue'
import { bruneiNow, type HijriMonth } from '@wsb/core'
import { fetchHijriMonths, toHijriMonthRows, toHijriMonths } from '@wsb/data/hijri'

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

export function useHijriMonths() {
  const { supabaseUrl: url, supabaseAnonKey: anonKey } = useRuntimeConfig().public
  const months = ref<HijriMonth[]>([])
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')
  const stale = ref(false)
  const today = ref(bruneiNow().date)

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

  return { months, state, stale, today, load }
}
