// specs/data/spec.md — Hijri months: the public read, and the payloads the
// `admin` function and the CLI importer share. No vendor types and no secrets.
//
// `Validation` is restated for the same reason as in `./notifications.ts`: Deno
// loads this module too, and a relative `.js` import resolves in only one of them.
import {
  SIGHTED_MONTHS,
  applySightings,
  hijriMonthLabel,
  parseHijriDate,
  sightingDate,
  type HijriMonth,
} from '@wsb/core'

export type Validation<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

/** The columns every reader selects. */
export const HIJRI_MONTH_COLUMNS =
  'hijri_year,hijri_month,published_start,start_date,moon_seen'

/** One month as `save_hijri_months` takes it. */
export interface HijriMonthRow {
  hijri_year: number
  hijri_month: number
  label: string
  published_start: string
  start_date: string
  moon_seen: boolean | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Rows (from the database or a device cache) to months; bad ones are dropped. */
export function toHijriMonths(rows: unknown): HijriMonth[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((value) => {
    const row = (value ?? {}) as Partial<HijriMonthRow>
    if (
      !Number.isInteger(row.hijri_year) ||
      !Number.isInteger(row.hijri_month) ||
      row.hijri_month! < 1 ||
      row.hijri_month! > 12 ||
      !ISO_DATE.test(row.published_start ?? '') ||
      !ISO_DATE.test(row.start_date ?? '')
    ) {
      return []
    }
    return [
      {
        year: row.hijri_year!,
        month: row.hijri_month!,
        published: row.published_start!,
        start: row.start_date!,
        moonSeen: typeof row.moon_seen === 'boolean' ? row.moon_seen : null,
      },
    ]
  })
}

/** Months with their starts worked out, in the form the database stores. */
export function toHijriMonthRows(months: readonly HijriMonth[]): HijriMonthRow[] {
  return applySightings(months).map((month) => ({
    hijri_year: month.year,
    hijri_month: month.month,
    label: hijriMonthLabel(month),
    published_start: month.published,
    start_date: month.start,
    moon_seen: month.moonSeen,
  }))
}

/**
 * Adds the months whose first day is in an import, and corrects the published
 * start of the ones already known. Recorded sightings are kept.
 */
export function withPublishedStarts(
  months: readonly HijriMonth[],
  records: readonly { prayerDate: string; hijriDate: string }[],
): HijriMonth[] {
  const result = new Map(
    months.map((month) => [`${month.year}-${month.month}`, month]),
  )
  const first = months.map((month) => month.published).sort()[0]
  for (const record of records) {
    const hijri = parseHijriDate(record.hijriDate)
    if (hijri?.day !== 1) continue
    // Older months stay as imported: the table starts where it was seeded.
    if (first && record.prayerDate < first) continue
    const key = `${hijri.year}-${hijri.month}`
    const known = result.get(key)
    result.set(key, {
      year: hijri.year,
      month: hijri.month,
      start: known?.start ?? record.prayerDate,
      moonSeen: known?.moonSeen ?? null,
      published: record.prayerDate,
    })
  }
  return [...result.values()]
}

export interface Sighting {
  year: number
  month: number
  /** null clears a recorded answer. */
  seen: boolean | null
}

/** Accepts a sighting only for a sighted month, from its evening's date on. */
export function validateSighting(
  value: unknown,
  months: readonly HijriMonth[],
  today: string,
): Validation<Sighting> {
  const input = (value ?? {}) as Partial<Record<keyof Sighting, unknown>>
  const { year, month, seen } = input
  if (seen !== true && seen !== false && seen !== null) {
    return { ok: false, error: 'Invalid answer' }
  }
  const known = months.find((item) => item.year === year && item.month === month)
  if (!known || !SIGHTED_MONTHS.includes(known.month)) {
    return { ok: false, error: 'Invalid month' }
  }
  const evening = sightingDate(applySightings(months), known)
  if (!evening) return { ok: false, error: 'Invalid month' }
  if (today < evening) return { ok: false, error: 'Too early' }
  return { ok: true, value: { year: known.year, month: known.month, seen } }
}

/** The months with one answer recorded or cleared, starts worked out again. */
export function recordSighting(
  months: readonly HijriMonth[],
  sighting: Sighting,
): HijriMonth[] {
  return applySightings(
    months.map((month) =>
      month.year === sighting.year && month.month === sighting.month
        ? { ...month, moonSeen: sighting.seen }
        : month,
    ),
  )
}

/** Public read over PostgREST; throws when it fails, so a shell keeps its cache. */
export async function fetchHijriMonths(
  source: { url: string; anonKey: string },
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<HijriMonth[]> {
  const query = new URLSearchParams({
    select: HIJRI_MONTH_COLUMNS,
    order: 'hijri_year.asc,hijri_month.asc',
  })
  const response = await fetchImpl(`${source.url}/rest/v1/hijri_months?${query}`, {
    headers: {
      apikey: source.anonKey,
      Authorization: `Bearer ${source.anonKey}`,
      Accept: 'application/json',
    },
  })
  if (!response.ok) throw new Error(`Supabase request failed: ${response.status}`)
  const months = toHijriMonths(await response.json())
  if (months.length === 0) throw new Error('No Hijri months')
  return months
}
