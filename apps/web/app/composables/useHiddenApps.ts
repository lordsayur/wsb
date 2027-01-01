// specs/web/spec.md (Admin menu) — the mini apps that are off the menu: the device's copy
// first, then one refresh per visit. Plain `fetch`, no `supabase-js`.
import { shallowRef } from 'vue'
import { fetchHiddenApps, isMiniAppId, type MiniAppId } from '@wsb/data/menu'

const CACHE_KEY = 'wsb.hiddenApps.v1'

/** One for the whole app; only ever set in a browser, so renders on the server share nothing. */
const hidden = shallowRef<readonly MiniAppId[]>([])
export const useHiddenApps = () => hidden

export function keepHiddenApps(ids: readonly MiniAppId[]) {
  hidden.value = ids
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(ids))
  } catch {
    // Best effort: without storage the next visit simply reads again.
  }
}

/** After mount, so the server's markup and the first client render agree. */
export async function loadHiddenApps(source: { url: string; anonKey: string }) {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')
    if (Array.isArray(kept)) hidden.value = kept.filter(isMiniAppId)
  } catch {
    // Nothing kept, or damaged: all are shown.
  }
  if (!source.url || !source.anonKey) return
  try {
    keepHiddenApps(await fetchHiddenApps(source))
  } catch {
    // Offline: the last list stays.
  }
}
