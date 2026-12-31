import { describe, expect, it, vi } from 'vitest'
import {
  fetchMosqueRows,
  normalizeEmail,
  toActivities,
  toMosques,
  toSlug,
  toTimeField,
  validateActivity,
  validateHours,
  validateMosque,
  validateSuggestion,
} from './mosques.js'

// specs/mosques/spec.md
const row = {
  id: 'a',
  slug: 'omar',
  name: 'Masjid Omar',
  kind: 'mosque',
  district: 'temburong',
  address: 'Pusat Bandar',
  lat: 4.88,
  lng: 114.93,
  photo_path: 'a/1.jpg',
}
const activity = {
  id: 'x',
  mosque_id: 'a',
  title: 'Kelas',
  details: '',
  activity_date: '2027-01-01',
  weekly: true,
  until: null,
  start_time: '19:30:00',
  after_prayer: null,
  end_time: null,
  cancelled_dates: ['2027-01-08', 'soon'],
}

describe('rows', () => {
  it('reads mosques, with the address of the photo, and drops what is broken', () => {
    const found = toMosques([row, { ...row, lat: null }, { ...row, kind: 'x' }, null], 'https://db')
    expect(found.map(({ position }) => position)).toEqual([{ lat: 4.88, lng: 114.93 }, null])
    expect(found[0]!.photo).toBe('https://db/storage/v1/object/public/mosques/a/1.jpg')
    expect(found[0]!.avatar).toBe('https://db/storage/v1/object/public/mosques/a/1-s.jpg')
    expect(toMosques([{ ...row, photo_path: '' }], 'https://db')[0]).toMatchObject({ photo: '', avatar: '' })
  })
  it('credits a photo that is not our own, and only while it is there', () => {
    const credited = {
      ...row,
      photo_author: 'Pangalau',
      photo_license: 'CC BY-SA 4.0',
      photo_source: 'https://commons.wikimedia.org/wiki/File:A.jpg',
    }
    const credit = (value: object) => toMosques([value], 'https://db')[0]!.photoCredit
    expect(credit(row)).toBeNull()
    expect(credit(credited)).toEqual({
      author: 'Pangalau',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      source: 'https://commons.wikimedia.org/wiki/File:A.jpg',
    })
    expect(credit({ ...credited, photo_path: '' })).toBeNull()
    expect(credit({ ...credited, photo_source: 'javascript:alert(1)' })).toBeNull()
    expect(credit({ ...credited, photo_license: 'Public domain' })?.licenseUrl).toBe('')
    expect(toMosques('nothing', '')).toEqual([])
  })

  it('reads activities, which start at a time or after a prayer, never both', () => {
    const found = toActivities([
      activity,
      { ...activity, start_time: null, after_prayer: 'maghrib' },
      { ...activity, after_prayer: 'maghrib' },
      { ...activity, start_time: null },
      { ...activity, activity_date: '2027-02-30' },
    ])
    expect(found.map((item) => [item.start, item.afterPrayer])).toEqual([
      [1170, null],
      [null, 'maghrib'],
    ])
    expect(found[0]!.cancelled).toEqual(['2027-01-08'])
    expect(toTimeField(found[0]!.start)).toBe('19:30')
  })
})

describe('fetchMosqueRows', () => {
  it('asks for what is shown and still to come', async () => {
    const fetchImpl = vi.fn(async (_input: string | URL | Request) => Response.json([]))
    await fetchMosqueRows({ url: 'https://db', anonKey: 'k' }, '2026-12-30', fetchImpl)
    const urls = fetchImpl.mock.calls.map(([input]) => decodeURIComponent(String(input)))
    expect(urls[0]).toContain('hidden=is.false')
    expect(urls[1]).toContain(
      'or=(activity_date.gte.2026-12-30,and(weekly.is.true,or(until.is.null,until.gte.2026-12-30)))',
    )
  })

  it('fails as a whole, so half an answer never replaces the cache', async () => {
    const fetchImpl = async (input: string | URL | Request) =>
      String(input).includes('activities') ? new Response('', { status: 500 }) : Response.json([])
    await expect(
      fetchMosqueRows({ url: 'https://db', anonKey: 'k' }, '2026-12-30', fetchImpl),
    ).rejects.toThrow('mosque_activities: 500')
  })
})

describe('validateActivity', () => {
  const good = { title: ' Kelas ', activity_date: '2027-01-01', start_time: '19:30' }
  it('keeps a good one, tidied', () => {
    expect(validateActivity({ ...good, weekly: true, until: '2027-03-01', end_time: '21:00' })).toEqual({
      ok: true,
      value: {
        title: 'Kelas',
        details: '',
        activity_date: '2027-01-01',
        weekly: true,
        until: '2027-03-01',
        start_time: '19:30',
        after_prayer: null,
        end_time: '21:00',
      },
    })
    expect(validateActivity({ ...good, start_time: '', after_prayer: 'isyak' }).ok).toBe(true)
  })

  it.each([
    ['no title', { title: ' ' }],
    ['a long title', { title: 'x'.repeat(121) }],
    ['a day that does not exist', { activity_date: '2027-02-30' }],
    ['no start', { start_time: '' }],
    ['two starts', { after_prayer: 'isyak' }],
    ['a prayer that is not one', { start_time: '', after_prayer: 'syuruk' }],
    ['an end before the start', { end_time: '19:00' }],
    ['a last day before the first', { weekly: true, until: '2026-12-31' }],
    ['a last day on a single day', { until: '2027-03-01' }],
  ])('refuses %s', (_, change) => {
    expect(validateActivity({ ...good, ...change }).ok).toBe(false)
  })
})

describe('validateMosque', () => {
  it('lets the position wait, but not half of it, and keeps it in Brunei', () => {
    expect(validateMosque(row).ok).toBe(true)
    expect(validateMosque({ ...row, lat: null, lng: null }).ok).toBe(true)
    expect(validateMosque({ ...row, lat: 114.93, lng: 4.88 }).ok).toBe(false)
    expect(validateMosque({ ...row, lat: null }).ok).toBe(false)
    expect(validateMosque({ ...row, kind: 'temple' }).ok).toBe(false)
  })
})

describe('validateHours', () => {
  it('takes both times, or none to clear them', () => {
    expect(validateHours({ opens: '04:30', closes: '21:30:00' })).toEqual({
      ok: true,
      value: { opens: '04:30', closes: '21:30' },
    })
    expect(validateHours({ opens: '', closes: null })).toEqual({
      ok: true,
      value: { opens: null, closes: null },
    })
    expect(toMosques([{ ...row, opens: '04:30:00', closes: '21:30:00' }], '')[0]!.hours).toEqual({
      opens: 270,
      closes: 1290,
    })
    expect(toMosques([row], '')[0]!.hours).toBeNull()
  })
  it.each([
    { opens: '04:30' },
    { closes: '21:30' },
    { opens: '21:30', closes: '04:30' },
    { opens: '04:30', closes: '04:30' },
    { opens: '25:00', closes: '26:00' },
  ])('refuses %j', (value) => expect(validateHours(value).ok).toBe(false))
})

describe('validateSuggestion', () => {
  const sent = { name: ' Surau Baru ', kind: 'surau', district: 'belait', address: '', note: '' }

  it('keeps what it asks for and nothing else', () => {
    expect(validateSuggestion({ ...sent, lat: 4.88, hidden: false, email: 'a@b.c' })).toEqual({
      ok: true,
      value: { ...sent, name: 'Surau Baru' },
    })
  })
  it.each([null, {}, { ...sent, name: '' }, { ...sent, kind: 'x' }, { ...sent, note: 'x'.repeat(501) }])(
    'refuses %j',
    (value) => expect(validateSuggestion(value).ok).toBe(false),
  )
})

describe('names', () => {
  it('makes an address from a name', () => {
    expect(toSlug("Masjid Omar 'Ali Saifuddien")).toBe('omar-ali-saifuddien')
    expect(toSlug('Masjid Kampong Beribi')).toBe('beribi')
    expect(toSlug('مسجد')).toBe('')
  })
  it('tidies an email', () => {
    expect(normalizeEmail(' Ali@Example.com ')).toBe('ali@example.com')
    expect(normalizeEmail('ali')).toBeNull()
  })
})
