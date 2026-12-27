import { describe, expect, it } from 'vitest'
import {
  MORA_PAGE_URL,
  fetchMoraItems,
  moraTableUrls,
  moraTimeTo24Hour,
  normalizeMoraItems,
  toSql,
  type MoraItem,
} from './mora.js'

// specs/data/spec.md — MORA source adapter acceptance criteria.
const TABLE =
  'https:\\/\\/www.mora.gov.bn\\/wp-admin\\/admin-ajax.php?action=ninja_tables_dt_public\\u0026table_id='
const page = (...ids: string[]) =>
  ids.map((id) => `{"show_info":true,"ajax_url":"${TABLE}${id}"}`).join('<script>')

describe('moraTableUrls', () => {
  it('reads the table addresses written in the page', () => {
    expect(moraTableUrls(page('1249', '2134', '1249'))).toEqual([
      'https://www.mora.gov.bn/wp-admin/admin-ajax.php?action=ninja_tables_dt_public&table_id=1249',
      'https://www.mora.gov.bn/wp-admin/admin-ajax.php?action=ninja_tables_dt_public&table_id=2134',
    ])
  })

  it('never follows the page to another site', () => {
    expect(
      moraTableUrls('"ajax_url":"https://example.com/?action=ninja_tables_dt_public"'),
    ).toEqual([])
  })
})

describe('fetchMoraItems', () => {
  const row = (date: string) => ({ date, tarikh: '1 Rejab 1448 H', suboh: '4.51' })

  function fakeFetch(html: string, tables: Record<string, unknown[]>) {
    const asked: URL[] = []
    const impl = (async (input: string) => {
      const url = new URL(input)
      if (url.pathname === '/') return new Response(html)
      asked.push(url)
      return Response.json({ data: tables[url.searchParams.get('table_id')!] ?? [] })
    }) as unknown as typeof fetch
    return { impl, asked }
  }

  it('skips other tables and keeps only the requested month', async () => {
    const { impl, asked } = fakeFetch(page('1', '1249'), {
      '1': [{ title: 'Pengumuman' }],
      '1249': [row('2026-10-01'), row('2026-11-01'), row('1/10/2026')],
    })
    const items = await fetchMoraItems('2026-10', impl)
    expect(items.map((item) => item.date)).toEqual(['2026-10-01'])
    expect(asked[1]!.searchParams.get('search[value]')).toBe('2026-10')
  })

  it('returns nothing for a month MORA has not published', async () => {
    const { impl } = fakeFetch(page('1249'), {})
    expect(await fetchMoraItems('2027-01', impl)).toEqual([])
  })

  it('fails when the page no longer has a table', async () => {
    const { impl } = fakeFetch('<html></html>', {})
    await expect(fetchMoraItems('2026-10', impl)).rejects.toThrow(/no prayer times table/)
  })
})

describe('moraTimeTo24Hour', () => {
  it('keeps morning times as-is', () => {
    expect(moraTimeTo24Hour('subuh', '4.51')).toBe('04:51:00')
  })

  it('keeps noon as 12', () => {
    expect(moraTimeTo24Hour('zuhur', '12.11')).toBe('12:11:00')
  })

  it('adds 12 hours to afternoon times', () => {
    expect(moraTimeTo24Hour('asar', '3.23')).toBe('15:23:00')
    expect(moraTimeTo24Hour('maghrib', '6.12')).toBe('18:12:00')
    expect(moraTimeTo24Hour('isyak', '7.21')).toBe('19:21:00')
  })

  it('returns null for empty cells', () => {
    expect(moraTimeTo24Hour('imsak', '-')).toBeNull()
    expect(moraTimeTo24Hour('imsak', '  ')).toBeNull()
  })
})

describe('normalizeMoraItems', () => {
  const item: MoraItem = {
    date: '2026-10-02',
    tarikh: '20 Rabiulakhir 1448 H',
    imsak: '4.41',
    suboh: '4.51',
    syuruk: '6.08',
    doha: '6.30',
    zohor: '12.11',
    asar: '3.23',
    maghrib: '6.12',
    isyak: '7.21',
  }

  it('produces one record per prayer time', () => {
    const records = normalizeMoraItems([item])
    expect(records).toHaveLength(8)
    expect(records[0]).toEqual({
      prayerDate: '2026-10-02',
      prayer: 'imsak',
      time: '04:41:00',
      hijriDate: '20 Rabiulakhir 1448 H',
      sourceUrl: MORA_PAGE_URL,
    })
    expect(records.map((record) => record.prayer)).toEqual([
      'imsak',
      'subuh',
      'syuruk',
      'doha',
      'zuhur',
      'asar',
      'maghrib',
      'isyak',
    ])
  })

  it('keeps one record per prayer when MORA repeats a date', () => {
    const records = normalizeMoraItems([
      item,
      { ...item, tarikh: '21 Rabiulakhir 1448 H', imsak: '4.42' },
    ])
    expect(records).toHaveLength(8)
    expect(records[0]).toEqual({
      prayerDate: '2026-10-02',
      prayer: 'imsak',
      time: '04:42:00',
      hijriDate: '21 Rabiulakhir 1448 H',
      sourceUrl: MORA_PAGE_URL,
    })
  })
})

describe('toSql', () => {
  it('emits one upsert value per record', () => {
    const sql = toSql(
      normalizeMoraItems([
        {
          date: '2026-10-02',
          tarikh: '20 Rabiulakhir 1448 H',
          imsak: '4.41',
          suboh: '4.51',
        },
      ]),
    )
    expect(sql).toContain(
      "('2026-10-02', 'imsak', '04:41:00', '20 Rabiulakhir 1448 H'",
    )
    expect(sql).toContain('on conflict (prayer_date, prayer)')
  })
})
