import { describe, expect, it } from 'vitest'
import { eveningAt, moonForecast } from '@wsb/core/moon'
import {
  SKY,
  clockText,
  compassIn,
  crescentPath,
  degrees,
  hijriMonthNames,
  monthTitle,
  parseHijriMonth,
  skyColours,
  skyFrame,
  skyPlace,
  toMoonAnswer,
  toSiteItems,
  whenText,
  type MoonFormat,
} from './moon'

const format: MoonFormat = {
  t: (key, params) => `${key}${params ? ` ${Object.values(params).join(' ')}` : ''}`,
  locale: 'en',
  timeFormat: '24h',
}
const evening = eveningAt('tanjungBatu', '2026-03-19')

// specs/moon-sighting/spec.md
describe('moon texts', () => {
  it('never rounds a figure up to the criterion', () => {
    expect(degrees(6.39, 'en')).toBe('6.3°')
    expect(degrees(6.4, 'en')).toBe('6.4°')
    expect(degrees(3, 'en')).toBe('3.0°')
    expect(degrees(4.82, 'ar')).toBe('٤٫٨°')
  })
  it('prints the minute the official table does', () => {
    expect(clockText(evening.sunset, format)).toBe('18:31')
    expect(clockText(evening.moonset, format)).toBe('18:43')
  })
  it('names months in the locale', () => {
    expect(monthTitle({ year: 1448, month: 8 }, 'en')).toBe('Syaaban 1448')
    expect(hijriMonthNames('ar')[8]).toBe('رمضان')
    expect(new Set(hijriMonthNames('ms')).size).toBe(12)
  })
  it('reads a month from the address, or nothing', () => {
    expect(parseHijriMonth('1448-8', 1440, 1500)).toEqual({ year: 1448, month: 8 })
    for (const bad of [null, '', '1448', '1448-13', '1448-0', '1399-1', '1501-1', 'x-1']) {
      expect(parseHijriMonth(bad, 1440, 1500)).toBeNull()
    }
  })
  it('says why the crescent cannot be seen', () => {
    const why = (month: number, year = 1448) =>
      toMoonAnswer(moonForecast({ year, month }, [], '2027-01-01'), 'tanjungBatu', format)
    expect(why(8)).toMatchObject({
      title: 'Syaaban 1448',
      starts: 'moon.starts Sunday, January 10, 2027',
      basis: 'moon.basis.calculated',
      reason: 'moon.reason.close',
    })
    expect(why(10, 1447).reason).toBe('moon.reason.both')
    expect(why(10).reason).toBe('moon.reason.sets')
    expect(why(10).basis).toBe('moon.basis.tentative')
  })
  it('gives no height or minutes to a moon that has set', () => {
    const [item] = toSiteItems([eveningAt('tanjungBatu', '2027-02-06')], format)
    const facts = Object.fromEntries(item!.facts.map(({ id, value }) => [id, value]))
    expect(facts).toMatchObject({ height: 'moon.below', up: 'moon.below' })
  })
  it('counts down to the evening', () => {
    const at = (days: number) =>
      whenText({ days, evening: '2027-01-08', month: {} as never }, format).split(' ')[0]
    expect([7, 1, 0, -1].map(at)).toEqual([
      'moon.when.days', 'moon.when.tomorrow', 'moon.when.today', 'moon.when.over',
    ])
  })
})

describe('moon drawings', () => {
  it('puts the horizon, height and direction where they belong', () => {
    const frame = skyFrame(evening.sky)
    const moon = skyPlace(evening.sky.moon, frame)
    const sun = skyPlace(evening.sky.sun, frame)
    expect(moon.y).toBeLessThan(SKY.horizon)
    expect(sun.y).toBeGreaterThan(SKY.horizon)
    // Facing west, north is to the right.
    expect(moon.x).toBeGreaterThan(sun.x)
    expect(compassIn(frame).map(({ id }) => id)).toEqual(['w'])
  })
  it('keeps a high moon inside the view', () => {
    const late = eveningAt('tanjungBatu', '2027-01-10').sky
    expect(skyPlace(late.moon, skyFrame(late, 8)).y).toBeGreaterThan(0)
  })
  it('always names a compass point', () => {
    for (let azimuth = 235; azimuth <= 305; azimuth++) {
      expect(compassIn({ azimuth, span: 12 }).length, String(azimuth)).toBeLessThanOrEqual(2)
    }
  })
  it('draws a hairline at least, half a disc at half', () => {
    expect(crescentPath(0.0001, 10, 1)).toBe(crescentPath(0.05, 10, 1))
    expect(crescentPath(0.5, 10, 1)).toContain('A10 0.00')
  })
  it('darkens as the sun goes down', () => {
    expect(skyColours(20)).toEqual(skyColours(8))
    expect(skyColours(-30).top).toBe('rgb(10 18 38)')
    expect(skyColours(0).low).toBe('rgb(226 148 92)')
  })
})
