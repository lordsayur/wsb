import { describe, expect, it } from 'vitest'
import {
  fetchHijriMonths,
  recordSighting,
  toHijriMonthRows,
  toHijriMonths,
  validateSighting,
  withPublishedStarts,
} from './hijri.js'

// specs/data/spec.md — Hijri months acceptance criteria.
const row = (year: number, month: number, start: string, seen: boolean | null = null) => ({
  hijri_year: year,
  hijri_month: month,
  published_start: start,
  start_date: start,
  moon_seen: seen,
})
const ROWS = [
  row(1448, 8, '2027-01-10'),
  row(1448, 9, '2027-02-08'),
  row(1448, 10, '2027-03-10'),
]
const months = toHijriMonths(ROWS)

describe('toHijriMonths', () => {
  it('drops rows that are not a month', () => {
    expect(
      toHijriMonths([...ROWS, null, row(1448, 13, '2027-06-06'), row(1449, 1, 'soon')]),
    ).toHaveLength(3)
    expect(toHijriMonths({ message: 'no' })).toEqual([])
  })
})

describe('validateSighting', () => {
  const input = { year: 1448, month: 9, seen: true }

  it('opens on the day the crescent is looked for', () => {
    expect(validateSighting(input, months, '2027-02-06')).toEqual({
      ok: false,
      error: 'Too early',
    })
    expect(validateSighting(input, months, '2027-02-07')).toEqual({
      ok: true,
      value: input,
    })
  })

  it('can be cleared', () => {
    expect(validateSighting({ ...input, seen: null }, months, '2027-02-08').ok).toBe(true)
  })

  it('rejects months without a sighting, unknown months and other answers', () => {
    const today = '2027-12-31'
    expect(validateSighting({ ...input, month: 8 }, months, today).ok).toBe(false)
    expect(validateSighting({ ...input, year: 1450 }, months, today).ok).toBe(false)
    expect(validateSighting({ ...input, seen: 'yes' }, months, today).ok).toBe(false)
    expect(validateSighting({ year: 1448, month: 9 }, months, today).ok).toBe(false)
    expect(validateSighting(null, months, today).ok).toBe(false)
  })
})

describe('recordSighting', () => {
  it('writes the rows the database stores, and clears back to the same ones', () => {
    const unseen = recordSighting(months, { year: 1448, month: 9, seen: false })
    expect(toHijriMonthRows(unseen)[1]).toEqual({
      hijri_year: 1448,
      hijri_month: 9,
      label: 'Ramadan 1448 H',
      published_start: '2027-02-08',
      start_date: '2027-02-09',
      moon_seen: false,
    })
    expect(recordSighting(unseen, { year: 1448, month: 9, seen: null })).toEqual(months)
  })
})

describe('withPublishedStarts', () => {
  it('adds a month that starts inside the import', () => {
    const next = withPublishedStarts(months, [
      { prayerDate: '2027-04-08', hijriDate: '30 Syawal 1448 H' },
      { prayerDate: '2027-04-09', hijriDate: '1 Zulkaedah 1448 H' },
      { prayerDate: '2027-04-09', hijriDate: '1 Zulkaedah 1448 H' },
    ])
    expect(next).toHaveLength(4)
    expect(next[3]).toMatchObject({ month: 11, published: '2027-04-09', moonSeen: null })
  })

  it('keeps a recorded sighting', () => {
    const unseen = recordSighting(months, { year: 1448, month: 9, seen: false })
    const next = withPublishedStarts(unseen, [
      { prayerDate: '2027-02-08', hijriDate: '1 Ramadan 1448 H' },
    ])
    expect(toHijriMonthRows(next)[1]).toMatchObject({
      start_date: '2027-02-09',
      moon_seen: false,
    })
  })

  it('leaves months before the first known one alone', () => {
    expect(
      withPublishedStarts(months, [
        { prayerDate: '2026-02-19', hijriDate: '1 Ramadhan 1447' },
      ]),
    ).toEqual(months)
  })
})

describe('fetchHijriMonths', () => {
  const source = { url: 'https://db.example', anonKey: 'anon' }

  it('reads the public table', async () => {
    let asked = ''
    const result = await fetchHijriMonths(source, (async (url: string) => {
      asked = url
      return Response.json(ROWS)
    }) as unknown as typeof fetch)
    expect(result).toEqual(months)
    expect(asked).toContain('/rest/v1/hijri_months?select=hijri_year')
  })

  it('throws on a failed or empty read, so the cache is kept', async () => {
    const reply = (response: Response) => (async () => response) as unknown as typeof fetch
    await expect(
      fetchHijriMonths(source, reply(new Response('', { status: 500 }))),
    ).rejects.toThrow()
    await expect(fetchHijriMonths(source, reply(Response.json([])))).rejects.toThrow()
  })
})
