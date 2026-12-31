import { describe, expect, it } from 'vitest'
import type { Mosque, MosqueActivity } from '@wsb/core'
import en from '../../i18n/locales/en.json'
import { activityTime, directionsLinks, editorPath, formatDistance, gapsOf, hoursText, mailto, similarMosques, toActivityDays, toMosqueList } from './mosques'

// specs/mosques/spec.md — display-ready mosques.
const t = (key: string, params: Record<string, string> = {}) => {
  const text = key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown>)[part], en)
  return String(text).replace(/\{(\w+)\}/g, (_, name: string) => params[name]!)
}
const format = { t, locale: 'en', timeFormat: '24h' as const }

const mosque = (id: string, name: string, extra: Partial<Mosque> = {}): Mosque => ({
  id,
  slug: id,
  name,
  kind: 'mosque',
  district: 'bruneiMuara',
  address: '',
  photo: '',
  avatar: '',
  photoCredit: null,
  privatelyOwned: false,
  active: true,
  position: { lat: 4.889, lng: 114.939 },
  hours: null,
  ...extra,
})
it('gives editors the address of their mosque, and nothing else', () => {
  expect(editorPath({ id: '3f0c-1' })).toBe('/admin/mosques?mosque=3f0c-1')
})

it('writes an email that its address cannot change', () => {
  expect(mailto('ali@example.com', 'A & B', 'x\ny?z=1')).toBe('mailto:ali@example.com?subject=A%20%26%20B&body=x%0Ay%3Fz%3D1')
  expect(mailto('a?cc=b&c@d.bn', 's', 'b')).toBe('mailto:a%3Fcc%3Db%26c@d.bn?subject=s&body=b')
})

const list = [
  mosque('omar', "Masjid Omar 'Ali Saifuddien", { address: 'Pusat Bandar' }),
  mosque('beribi', 'Masjid Kampong Beribi', { position: { lat: 4.8877, lng: 114.9007 } }),
  mosque('telisai', 'Masjid Kampong Telisai', { district: 'tutong', position: { lat: 4.735, lng: 114.564 } }),
]
const activity: MosqueActivity = {
  id: 'a',
  mosqueId: 'omar',
  title: 'Kelas',
  details: '',
  date: '2026-12-30',
  weekly: true,
  until: null,
  start: 1170,
  afterPrayer: null,
  end: null,
  cancelled: [],
  photo: '',
  avatar: '',
}

describe('mosque list', () => {
  const names = (filter: Partial<Parameters<typeof toMosqueList>[1]>) =>
    toMosqueList(list, { query: '', district: 'all', position: null, ...filter }, format).map(
      (item) => item.id,
    )
  it('goes by name, or by distance once there is a position', () => {
    expect(names({})).toEqual(['beribi', 'telisai', 'omar'])
    expect(names({ position: { lat: 4.889, lng: 114.939 } })).toEqual(['omar', 'beribi', 'telisai'])
  })
  it('puts favourites first, in the same order among themselves', () => {
    const favourites = ['omar', 'telisai', 'gone']
    expect(names({ favourites })).toEqual(['telisai', 'omar', 'beribi'])
    expect(names({ favourites, position: { lat: 4.889, lng: 114.939 } })).toEqual(['omar', 'telisai', 'beribi'])
    expect(names({ favourites, query: 'beribi' })).toEqual(['beribi'])
  })
  it('puts one that is not active last in its part, without hours', () => {
    const hours = { opens: 0, closes: 1439 }
    const closed = list.map((item) => ({ ...item, hours, active: item.id !== 'omar' }))
    const found = (favourites: string[], position: Mosque['position'] = null) =>
      toMosqueList(closed, { query: '', district: 'all', position, favourites }, format)
    expect(found([]).map(({ id }) => id)).toEqual(['beribi', 'telisai', 'omar'])
    expect(found([], list[0]!.position).map(({ id }) => id)).toEqual(['beribi', 'telisai', 'omar'])
    expect(found(['omar', 'telisai']).map(({ id }) => id)).toEqual(['telisai', 'omar', 'beribi'])
    expect(found([]).map((item) => [item.active, item.hours !== ''])).toEqual([[true, true], [true, true], [false, false]])
  })
  it('finds every word, in the name or the place, whatever the apostrophes', () => {
    expect(names({ query: 'ali OMAR' })).toEqual(['omar'])
    expect(names({ query: 'omar ‘ali' })).toEqual(['omar'])
    expect(names({ query: 'bandar' })).toEqual(['omar'])
    expect(names({ query: 'omar beribi' })).toEqual([])
    expect(names({ district: 'tutong' })).toEqual(['telisai'])
  })
})

it('says what a mosque still lacks', () => {
  const full = { hidden: false, lat: 4.8, photo_path: 'a.jpg', opens: '04:30:00' }
  expect(gapsOf(full)).toEqual([])
  expect(gapsOf({ ...full, hidden: true })).toEqual(['inactive'])
  expect(gapsOf({ ...full, lat: null })).toEqual(['location'])
  expect(gapsOf({ ...full, photo_path: '' })).toEqual(['photo'])
  expect(gapsOf({ ...full, opens: null })).toEqual(['hours'])
  expect(gapsOf({ hidden: true, lat: null, photo_path: '', opens: null })).toEqual(['inactive', 'location', 'photo', 'hours'])
})

describe('activity text', () => {
  it('names a time, a range or a prayer', () => {
    expect(activityTime(activity, format)).toBe('19:30')
    expect(activityTime({ ...activity, end: 1260 }, format)).toBe('19:30 – 21:00')
    expect(activityTime({ start: null, afterPrayer: 'maghrib', end: null }, format)).toBe('After Maghrib')
  })
  it('groups by day, naming today and tomorrow', () => {
    const on = (date: string) => ({ activity, mosque: list[0]!, date, startsAt: 1170 })
    const days = toActivityDays(
      [on('2026-12-30'), on('2026-12-30'), on('2026-12-31'), on('2027-01-01')],
      '2026-12-30',
      format,
    )
    expect(days.map((day) => [day.title, day.items.length])).toEqual([
      ['Today', 2],
      ['Tomorrow', 1],
      ['Friday, January 1, 2027', 1],
    ])
  })
})

it('rounds a distance to what a phone can know', () => {
  expect([0.01, 0.42, 0.98, 2.14, 9.96, 38.4].map((km) => formatDistance(km, format))).toEqual([
    '50 m',
    '400 m',
    '1 km',
    '2.1 km',
    '10 km',
    '38 km',
  ])
})

it('gives the map apps the mosque and nothing of the reader', () => {
  const place = { name: "Masjid 'Ali", lat: 4.889, lng: 114.939 }
  const links = directionsLinks(place)
  expect(links.map(({ label, href }) => [label, href])).toEqual([
    ['Google Maps', 'https://www.google.com/maps/dir/?api=1&destination=4.889,114.939'],
    ['Apple Maps', 'https://maps.apple.com/?daddr=4.889,114.939'],
    ['Waze', 'https://waze.com/ul?ll=4.889,114.939&navigate=yes'],
  ])
  expect(directionsLinks(place, 'Other app')[3]).toEqual({
    label: 'Other app',
    href: "geo:4.889,114.939?q=4.889,114.939(Masjid%20'Ali)",
  })
})

it('lists a mosque of unknown position after the others, without a distance', () => {
  const lost = mosque('labi', 'Masjid Kampong Labi', { position: null })
  const rows = (position: { lat: number; lng: number } | null) =>
    toMosqueList([lost, ...list], { query: '', district: 'all', position }, format)
  expect(rows({ lat: 4.889, lng: 114.939 }).at(-1)).toMatchObject({ id: 'labi', distance: '' })
  expect(rows(null).map(({ id }) => id)).toContain('labi')
})

it('says the hours and whether it is open, and nothing when they are not known', () => {
  const hours = { opens: 270, closes: 1290 }
  expect(hoursText({ hours }, 600, format)).toBe('04:30 – 21:30 · Open now')
  expect(hoursText({ hours }, 1300, { ...format, timeFormat: '12h' })).toContain('Closed now')
  expect(hoursText({ hours: null }, 600, format)).toBe('')
})

it('finds the mosque a typed name may mean, not every mosque', () => {
  const ids = (name: string) => similarMosques(list, name, format).map(({ id }) => id)
  expect(ids('Masjid Kampong')).toEqual([])
  expect(ids('Masjid Kg Beribi')).toEqual(['beribi'])
})
