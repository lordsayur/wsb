// specs/data/spec.md — MORA source adapter. One row per prayer time.
/** Public page the app links to, and the page whose table is imported. */
export const MORA_PAGE_URL = 'https://www.mora.gov.bn/'

/** Source labels, ordered as shown on the MORA page. */
export const MORA_PRAYERS = [
  { prayer: 'imsak', column: 'imsak', meridiem: 'am' },
  { prayer: 'subuh', column: 'suboh', meridiem: 'am' },
  { prayer: 'syuruk', column: 'syuruk', meridiem: 'am' },
  { prayer: 'doha', column: 'doha', meridiem: 'am' },
  { prayer: 'zuhur', column: 'zohor', meridiem: 'noon' },
  { prayer: 'asar', column: 'asar', meridiem: 'pm' },
  { prayer: 'maghrib', column: 'maghrib', meridiem: 'pm' },
  { prayer: 'isyak', column: 'isyak', meridiem: 'pm' },
] as const

export type MoraPrayer = (typeof MORA_PRAYERS)[number]['prayer']

type MoraColumn = (typeof MORA_PRAYERS)[number]['column']

/** One row of the table on the MORA page; other columns are ignored. */
export type MoraItem = { date: string; tarikh?: string } & Partial<
  Record<MoraColumn, string>
>

export interface PrayerTimeRecord {
  prayerDate: string
  prayer: MoraPrayer
  time: string
  hijriDate: string
  sourceUrl: string
}

/** "3.23" + Asar => "15:23"; "12.11" + Zohor => "12:11". */
export function moraTimeTo24Hour(
  prayer: MoraPrayer,
  raw: string,
): string | null {
  const value = raw.trim()
  if (!value || value === '-') return null
  const match = /^(\d{1,2})[.:](\d{2})$/.exec(value)
  if (!match) throw new Error(`Invalid MORA time for ${prayer}: ${raw}`)
  let hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) {
    throw new Error(`Invalid MORA time for ${prayer}: ${raw}`)
  }
  const meridiem = MORA_PRAYERS.find((entry) => entry.prayer === prayer)?.meridiem
  if (meridiem === 'pm' && hour < 12) hour += 12
  if (meridiem === 'am' && hour === 12) hour = 0
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
}

/** Normalizes the table's rows into one record per prayer time. */
export function normalizeMoraItems(
  items: readonly MoraItem[],
): PrayerTimeRecord[] {
  const records = new Map<string, PrayerTimeRecord>()
  for (const item of items) {
    const hijriDate = item.tarikh?.trim() ?? ''
    for (const { prayer, column } of MORA_PRAYERS) {
      const raw = item[column]
      if (typeof raw !== 'string') continue
      const time = moraTimeTo24Hour(prayer, raw)
      if (!time) continue
      // A duplicated date would otherwise send two conflicting rows for the
      // same key; the later item wins.
      records.set(`${item.date}:${prayer}`, {
        prayerDate: item.date,
        prayer,
        time,
        hijriDate,
        sourceUrl: MORA_PAGE_URL,
      })
    }
  }
  return [...records.values()]
}

/** The addresses the MORA page loads its tables from, as written in the page. */
export function moraTableUrls(html: string): string[] {
  const urls = new Set<string>()
  for (const [, raw] of html.matchAll(
    /"ajax_url":("[^"]*ninja_tables_dt_public[^"]*")/g,
  )) {
    const url = JSON.parse(raw!) as string
    // Only ever follow the page to its own site.
    if (new URL(url).origin === new URL(MORA_PAGE_URL).origin) urls.add(url)
  }
  return [...urls]
}

const isMoraItem = (row: unknown): row is MoraItem => {
  const item = row as Partial<MoraItem> | null
  return typeof item?.date === 'string' && typeof item.suboh === 'string'
}

/**
 * One Brunei month (`YYYY-MM`) of the prayer times table; empty when MORA has
 * not published it. The page has other tables, so the first one that answers
 * with prayer rows is used.
 */
export async function fetchMoraItems(
  month: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MoraItem[]> {
  const load = async (url: string, accept: string) => {
    const response = await fetchImpl(url, { headers: { Accept: accept } })
    if (!response.ok) {
      throw new Error(`MORA request failed: ${response.status} ${response.statusText}`)
    }
    return response
  }

  const urls = moraTableUrls(await (await load(MORA_PAGE_URL, 'text/html')).text())
  if (urls.length === 0) throw new Error('The MORA page has no prayer times table')

  for (const address of urls) {
    const url = new URL(address)
    url.searchParams.set('draw', '1')
    url.searchParams.set('start', '0')
    url.searchParams.set('length', '100')
    url.searchParams.set('search[value]', month)
    const response = await load(url.href, 'application/json')
    const body = (await response.json()) as { data?: unknown }
    if (!Array.isArray(body.data)) continue
    // The search matches any column, so the date decides.
    const items = body.data
      .filter(isMoraItem)
      .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
      .filter((item) => item.date.startsWith(`${month}-`))
    if (items.length > 0) return items
  }
  return []
}

/** SQL seed with the same upsert semantics as the REST import. */
export function toSql(records: readonly PrayerTimeRecord[]): string {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`
  const values = records.map(
    (record) =>
      `  (${quote(record.prayerDate)}, ${quote(record.prayer)}, ` +
      `${quote(record.time)}, ${quote(record.hijriDate)}, ` +
      `${quote(record.sourceUrl)})`,
  )
  return [
    `-- Seed: MORA/KHEU prayer times, ${records[0]?.prayerDate} .. ${records.at(-1)?.prayerDate}.`,
    '-- One row per prayer time; regenerate with `pnpm import:mora --sql`.',
    'insert into public.prayer_times',
    '  (prayer_date, prayer, time, hijri_date, source_url)',
    'values',
    values.join(',\n'),
    'on conflict (prayer_date, prayer) do update set',
    '  time = excluded.time,',
    '  hijri_date = excluded.hijri_date,',
    '  source_url = excluded.source_url,',
    '  updated_at = now();',
    '',
  ].join('\n')
}
