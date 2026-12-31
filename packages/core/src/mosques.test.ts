import { describe, expect, it } from 'vitest'
import {
  activityOccurrences,
  distanceKm,
  districtAt,
  isOpen,
  isOver,
  favouriteMosques,
  liveValues,
  mergeEntries,
  mosqueDigest,
  nearestMosques,
  stampEntries,
  type Mosque,
  type MosqueActivity,
} from './index.js'

// specs/mosques/spec.md
const mosque = (id: string, lat: number, lng: number, extra: Partial<Mosque> = {}): Mosque => ({
  id,
  slug: id,
  name: id,
  kind: 'mosque',
  district: 'bruneiMuara',
  address: '',
  photo: '',
  avatar: '',
  photoCredit: null,
  privatelyOwned: false,
  active: true,
  position: { lat, lng },
  hours: null,
  ...extra,
})
const omar = mosque('omar', 4.88942, 114.9392)
const jame = mosque('jame', 4.89798, 114.92191)
const tutong = mosque('tutong', 4.80644, 114.66209, { district: 'tutong' })
const bangar = mosque('bangar', 4.70766, 115.07078, { district: 'temburong' })
const all = [tutong, bangar, jame, omar]
const here = omar.position!
const unplaced = mosque('unplaced', 0, 0, { position: null })

const activity = (id: string, mosqueId: string, extra: Partial<MosqueActivity> = {}): MosqueActivity => ({
  id,
  mosqueId,
  title: id,
  details: '',
  date: '2026-12-30',
  weekly: false,
  until: null,
  start: 600,
  afterPrayer: null,
  end: null,
  cancelled: [],
  photo: '',
  avatar: '',
  ...extra,
})
const at = (minutes: number, date = '2026-12-30') => ({ date, minutes })
const ids = (items: { activity: MosqueActivity; date: string }[]) =>
  items.map((item) => `${item.date} ${item.activity.id}`)

describe('distance', () => {
  it('measures in a straight line, nearest first, without those of no known position', () => {
    expect(distanceKm(here, here)).toBe(0)
    expect(distanceKm(here, jame.position!)).toBeCloseTo(2.14, 1)
    expect(nearestMosques([...all, unplaced], here).map((near) => near.mosque.id)).toEqual([
      'omar',
      'jame',
      'bangar',
      'tutong',
    ])
  })
})

it('is open from the opening minute until the closing one', () => {
  const hours = { opens: 270, closes: 1290 }
  expect([269, 270, 1289, 1290].map((minutes) => isOpen(hours, minutes))).toEqual([false, true, true, false])
  expect(isOpen({ opens: 0, closes: 1439 }, 1439)).toBe(true)
})

describe('districtAt', () => {
  const place = (id: string, lat: number, lng: number, district: Mosque['district']) =>
    mosque(id, lat, lng, { district })
  const pair = (district: Mosque['district']) => [
    place('a', 4.8, 114.6, district),
    place('b', 4.81, 114.61, district),
  ]
  const spot = { lat: 4.805, lng: 114.605 }

  it('names the district the two nearest mosques share', () => {
    for (const district of ['bruneiMuara', 'tutong', 'belait'] as const) {
      expect(districtAt([...pair(district), omar], spot)).toBe(district)
    }
  })
  it('counts Temburong as Brunei & Muara', () => {
    expect(districtAt(pair('temburong'), spot)).toBe('bruneiMuara')
    const [a, b] = [pair('temburong')[0]!, pair('bruneiMuara')[1]!]
    expect(districtAt([a, b], spot)).toBe('bruneiMuara')
  })
  it('does not guess at a border, far away or with too little to go by', () => {
    expect(districtAt([pair('tutong')[0]!, pair('bruneiMuara')[1]!], spot)).toBeNull()
    expect(districtAt(pair('tutong'), { lat: 3.14, lng: 101.69 })).toBeNull()
    expect(districtAt([pair('tutong')[0]!, unplaced], spot)).toBeNull()
    expect(districtAt([pair('tutong')[0]!, omar], spot)).toBeNull()
    expect(districtAt([], spot)).toBeNull()
  })
})

describe('activityOccurrences', () => {
  it('repeats a weekly activity across the end of a year, up to its last day', () => {
    const weekly = activity('class', 'omar', { date: '2026-12-25', weekly: true, until: '2027-01-08' })
    expect(ids(activityOccurrences(all, [weekly], '2026-12-26', 40))).toEqual([
      '2027-01-01 class',
      '2027-01-08 class',
    ])
    // Not before its first day.
    expect(activityOccurrences(all, [weekly], '2026-12-18', 7)).toEqual([])
  })

  it('leaves out a day that is called off, and only that day', () => {
    const weekly = activity('class', 'omar', { weekly: true, cancelled: ['2027-01-06'] })
    expect(ids(activityOccurrences(all, [weekly], '2026-12-30', 15))).toEqual([
      '2026-12-30 class',
      '2027-01-13 class',
    ])
  })

  it('orders by time, an activity after a prayer by the time of that prayer', () => {
    const list = [
      activity('night', 'omar', { start: 1200 }),
      activity('maghrib', 'tutong', { start: null, afterPrayer: 'maghrib' }),
      activity('evening', 'omar', { start: 1100 }),
    ]
    const found = activityOccurrences(all, list, '2026-12-30', 1, () => 1110)
    expect(ids(found).map((id) => id.split(' ')[1])).toEqual(['evening', 'maghrib', 'night'])
    // Tutong prays a minute later.
    expect(found[1]!.startsAt).toBe(1111)
    // Without that day's times it still falls in its place.
    expect(activityOccurrences(all, list, '2026-12-30', 1)[1]!.activity.id).toBe('maghrib')
  })

  it('drops an activity whose mosque is not shown', () => {
    expect(activityOccurrences(all, [activity('lost', 'gone')], '2026-12-30', 4)).toEqual([])
  })
})

describe('isOver', () => {
  const [open] = activityOccurrences(all, [activity('open', 'omar')], '2026-12-30', 1)
  const [ends] = activityOccurrences(all, [activity('ends', 'omar', { end: 630 })], '2026-12-30', 1)
  it('goes by the end, or two hours without one', () => {
    expect(isOver(ends!, at(629))).toBe(false)
    expect(isOver(ends!, at(630))).toBe(true)
    expect(isOver(open!, at(719))).toBe(false)
    expect(isOver(open!, at(720))).toBe(true)
    expect(isOver(open!, at(0, '2026-12-31'))).toBe(true)
  })
})

describe('mosqueDigest', () => {
  const activities = [
    activity('own', 'omar', { date: '2026-12-31' }),
    activity('done', 'omar', { start: 60 }),
    activity('late', 'omar', { date: '2027-01-02' }),
    activity('too-late', 'omar', { date: '2027-01-03' }),
    activity('jame-1', 'jame', { date: '2027-01-01' }),
    activity('bangar-1', 'bangar'),
    activity('tutong-1', 'tutong'),
  ]
  const digest = (
    position: { lat: number; lng: number } | null,
    district = 'bruneiMuara' as const,
    favourites: string[] = [],
  ) => mosqueDigest({ mosques: all, activities, now: at(500), position, district, favourites })

  it('leads with the nearest mosque: today and three days, without what is over', () => {
    const { nearest, own, others, away } = digest(here)
    expect(nearest?.mosque.id).toBe('omar')
    expect(ids(own)).toEqual(['2026-12-31 own', '2027-01-02 late'])
    // Close by only: Bangar is within 25 km, Tutong is not.
    expect(ids(others)).toEqual(['2026-12-30 bangar-1', '2027-01-01 jame-1'])
    expect(away).toBe(false)
  })

  it('shows at most five others, from the nearest mosques', () => {
    const many = [
      ...Array.from({ length: 5 }, (_, n) => activity(`jame-${n}`, 'jame', { date: '2027-01-02' })),
      activity('far', 'bangar'),
    ]
    const found = mosqueDigest({
      mosques: all,
      activities: many,
      now: at(500),
      position: here,
      district: 'bruneiMuara',
    })
    expect(found.others).toHaveLength(5)
    expect(found.others.every((item) => item.mosque.id === 'jame')).toBe(true)
  })

  it('goes by the district without a position, Temburong with Brunei-Muara', () => {
    const { nearest, own, others } = digest(null)
    expect(nearest).toBeNull()
    expect(own).toEqual([])
    expect(new Set(others.map((item) => item.mosque.id))).toEqual(new Set(['omar', 'jame', 'bangar']))
  })

  it('goes by the district for a reader abroad', () => {
    const found = digest({ lat: 51.5, lng: -0.1 })
    expect(found.nearest).toBeNull()
    expect(found.away).toBe(true)
    expect(found.others.length).toBeGreaterThan(0)
  })

  it('is empty, not broken, without mosques', () => {
    expect(
      mosqueDigest({ mosques: [], activities, now: at(0), position: here, district: 'belait' }),
    ).toEqual({ nearest: null, nearby: [], own: [], others: [], away: false })
  })

  it('leads with the nearest favourite close by, and still names the closer one', () => {
    const found = digest(here, 'bruneiMuara', ['bangar', 'tutong'])
    expect(found.nearest?.mosque.id).toBe('bangar')
    expect(found.nearby.map(({ mosque }) => mosque.id)).toEqual(['omar', 'jame'])
    expect(ids(found.own)).toEqual(['2026-12-30 bangar-1'])
    expect(ids(found.others)).toEqual(['2026-12-31 own', '2027-01-01 jame-1', '2027-01-02 late'])
    // The nearest of all may be the favourite.
    expect(digest(here, 'bruneiMuara', ['omar', 'jame'])).toMatchObject({
      nearest: { mosque: { id: 'omar' } },
      nearby: [{ mosque: { id: 'jame' } }, { mosque: { id: 'bangar' } }],
    })
  })

  it('does not lead with a favourite more than 25 km away, or one not shown', () => {
    const { nearest, nearby } = digest(here, 'bruneiMuara', ['tutong', 'gone'])
    expect(nearest?.mosque.id).toBe('omar')
    expect(nearby.map(({ mosque }) => mosque.id)).toEqual(['jame', 'bangar'])
  })

  it('names two more at most, and none farther than 25 km', () => {
    const more = [...all, mosque('next', 4.89, 114.94), mosque('after', 4.891, 114.941)]
    const nearby = (mosques: Mosque[], position = here) =>
      mosqueDigest({ mosques, activities, now: at(500), position, district: 'bruneiMuara' }).nearby.map(
        (item) => item.mosque.id,
      )
    expect(nearby(more)).toEqual(['next', 'after'])
    expect(nearby([omar, jame, tutong])).toEqual(['jame'])
    expect(nearby(all, tutong.position!)).toEqual([])
  })

  it('leaves out one that is not active, whatever else speaks for it', () => {
    const closed = { ...omar, active: false }
    const found = mosqueDigest({
      mosques: [closed, jame, bangar],
      activities,
      now: at(500),
      position: here,
      district: 'bruneiMuara',
      favourites: ['omar'],
    })
    expect(found.nearest?.mosque.id).toBe('jame')
    expect(found.nearby.map((item) => item.mosque.id)).toEqual(['bangar'])
    const noPosition = mosqueDigest({
      mosques: [closed, jame],
      activities,
      now: at(500),
      position: null,
      district: 'bruneiMuara',
      favourites: ['omar'],
    })
    for (const { own, others } of [found, noPosition]) {
      expect([...own, ...others].some((item) => item.mosque.id === 'omar')).toBe(false)
    }
  })

  it('gives favourites the first places among the others', () => {
    const many = [
      ...Array.from({ length: 5 }, (_, n) => activity(`jame-${n}`, 'jame')),
      activity('bangar-late', 'bangar', { date: '2027-01-02' }),
    ]
    const others = (position: typeof here | null) =>
      mosqueDigest({
        mosques: all,
        activities: many,
        now: at(500),
        position,
        district: 'belait',
        favourites: ['omar', 'bangar'],
      }).others
    expect(ids(others(here)).at(-1)).toBe('2027-01-02 bangar-late')
    expect(others(here)).toHaveLength(5)
    // Without a position, whatever the district.
    expect(ids(others(null))).toEqual(['2027-01-02 bangar-late'])
  })
})

describe('favourite mosques', () => {
  const [a, b] = ['3dff3663-0a3e-41e9-9a87-6c3d7d9242a2', 'da5d9bb5-d0bd-42d0-b957-741456f21a6e']
  const read = (values: Record<string, unknown>) => favouriteMosques.fromValues(values)

  it('come back as they were saved, without what is not one', () => {
    expect(read(favouriteMosques.toValues([b, a]))).toEqual([a, b])
    expect(read({ [a]: true, [b]: 'yes', nonsense: true, __proto__: true })).toEqual([a])
  })
  it('added on one device and removed on another are both kept', () => {
    const start = stampEntries({}, favouriteMosques.toValues([a]), 10)
    const added = stampEntries(start, favouriteMosques.toValues([a, b]), 20)
    const removed = stampEntries(start, {}, 30)
    expect(read(liveValues(mergeEntries(added, removed)))).toEqual([b])
  })
})
