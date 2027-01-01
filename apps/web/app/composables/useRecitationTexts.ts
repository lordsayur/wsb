// specs/yasin-tahlil/spec.md (Editing) — the texts to read: the bundle's at once, then the
// device's copy of what admins published, then a refresh. Plain `fetch`, no `supabase-js`.
import { computed, onMounted, ref, shallowRef } from 'vue'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { fetchTextRows, toTexts } from '@wsb/data/recitation/text'
import { loadAyahs } from '~/utils/recitationAyahs'
import { readTexts } from '~/utils/recitation'

const CACHE_KEY = 'wsb.texts.v1'

interface Kept {
  rows: unknown[]
  /** Those the bundle lacks, kept here so that a text is never there without them. */
  ayahs: Record<string, string>
}
const NOTHING: Kept = { rows: [], ayahs: {} }

function readCache(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Kept | null
    return Array.isArray(kept?.rows) && kept.ayahs ? kept : NOTHING
  } catch {
    return NOTHING
  }
}
function writeCache(kept: Kept) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(kept))
  } catch {
    // Best effort: without storage the page simply reads again next time.
  }
}

/** While `begun` says so the text stays as it is; the next visit has the new one. */
export function useRecitationTexts(begun: () => boolean = () => false) {
  const { supabaseUrl: url, supabaseAnonKey: anonKey } = useRuntimeConfig().public
  const kept = shallowRef<Kept>(NOTHING)
  /** Nothing more is coming. */
  const settled = ref(false)

  // After mount, so the server's markup and the first client render agree.
  onMounted(async () => {
    const cached = readCache()
    if (cached.rows.length) kept.value = cached
    try {
      if (!url || !anonKey) return
      const rows = await fetchTextRows({ url, anonKey })
      if (JSON.stringify(rows) === JSON.stringify(cached.rows)) return
      const blocks = toTexts(rows, QURAN_INDEX).flatMap(({ content }) => content.blocks)
      const next = { rows, ayahs: await loadAyahs(blocks) }
      writeCache(next)
      if (!begun()) kept.value = next
    } catch {
      // Offline, or no ayahs yet: what is here stays.
    } finally {
      settled.value = true
    }
  })

  const texts = computed(() => readTexts(kept.value.rows, kept.value.ayahs))
  return { parts: computed(() => texts.value.parts), doa: computed(() => texts.value.doa), settled }
}
