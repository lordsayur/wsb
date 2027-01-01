// specs/web/spec.md (Admin menu) — which mini apps admins took off the menu. The `admin`
// function (Deno) loads this too, so it imports nothing relative.
export const MINI_APP_IDS = [
  'prayerTimes',
  'importantDates',
  'missedFasts',
  'mosques',
  'moonSighting',
  'eclipses',
  'tasbih',
  'recitation',
  'doa',
  'recitations',
  'ayat',
] as const
export type MiniAppId = (typeof MINI_APP_IDS)[number]

export const isMiniAppId = (value: unknown): value is MiniAppId =>
  (MINI_APP_IDS as readonly unknown[]).includes(value)

/** Rows (from the database or a device's copy) to ids; whatever is unknown hides nothing. */
export const toHiddenApps = (rows: unknown): MiniAppId[] =>
  Array.isArray(rows)
    ? rows.map((row) => (row as { id?: unknown } | null)?.id).filter(isMiniAppId)
    : []

export async function fetchHiddenApps(
  { url, anonKey }: { url: string; anonKey: string },
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<MiniAppId[]> {
  const response = await fetchImpl(`${url}/rest/v1/hidden_apps?select=id`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  })
  if (!response.ok) throw new Error(`hidden_apps: ${response.status}`)
  return toHiddenApps(await response.json())
}
