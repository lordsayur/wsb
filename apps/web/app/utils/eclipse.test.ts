import { describe, expect, it } from 'vitest'
import { eclipsesOf, shadowAt, type EclipseBody } from '@wsb/core/eclipse'
import en from '../../i18n/locales/en.json'
import { bruneiText, eclipseDate, moonDepth, momentText, passText, shadowTube, shareText, stageText, toJumps } from './eclipse'

// specs/eclipses/spec.md
const t = (key: string, params: Record<string, unknown> = {}) =>
  String(key.split('.').reduce((at: any, part) => at[part], en)).replace(/\{(\w+)\}/g, (_, name) => String(params[name]))
const format = { t, locale: 'en', timeFormat: '24h' as const }
const on = (body: EclipseBody, date: string) => eclipsesOf(body).find((item) => eclipseDate(item) === date)!

describe('an eclipse in words', () => {
  it('says what Brunei sees', () => {
    expect(bruneiText(on('sun', '2027-08-02'), format)).toBe('Not visible from Brunei.')
    expect(bruneiText(on('moon', '2027-07-19'), format)).toMatch(/^Hard to notice/)
    expect(bruneiText(on('sun', '2028-07-22'), format)).toMatch(/47% of the sun covered\. From Brunei it is only partial\.$/)
    expect(bruneiText(on('sun', '2042-04-20'), format)).toMatch(/100% of the sun covered\.$/)
  })
  it('names the day before, for one that runs over midnight', () => {
    const item = on('moon', '2029-01-01')
    expect(momentText(item.brunei!.from, item, format)).toMatch(/31.*23:07/)
    expect(momentText(item.greatest, item, format)).toBe('00:52')
  })
  it('never rounds up to the whole disc', () => {
    expect(shareText(0.9999, 'en')).toBe('99%')
    expect(shareText(1, 'en')).toBe('100%')
  })
  it('tells a ring from a total one, and before from after', () => {
    const ring = on('sun', '2027-02-06')
    expect(stageText(ring, 'full', ring.greatest, format)).toMatch(/ring of light/)
    expect(stageText(ring, null, new Date(0), format)).toMatch(/not reached/)
    expect(stageText(ring, null, new Date('2050-01-01'), format)).toMatch(/has left/)
  })
  it('jumps to the deepest in Brunei only for the sun, in order of time', () => {
    const ids = toJumps(on('sun', '2028-07-22'), format).map(({ id }) => id)
    expect(ids).toEqual(['begins', 'full', 'brunei', 'greatest', 'fullEnds', 'ends'])
    expect(toJumps(on('moon', '2029-01-01'), format).some(({ id }) => id === 'brunei')).toBe(false)
  })
  it('says how far a month misses', () => {
    const pass = { at: new Date('2029-03-30'), up: -3, rising: true, eclipse: false }
    expect(passText(pass, 'moon', format)).toMatch(/19,100 km below the middle of the shadow\. No eclipse\.$/)
  })
})

describe('the drawn shadows', () => {
  it('are as wide at the moon and the Earth as calculated', () => {
    const moon = shadowAt('moon', new Date('2028-12-31T16:52Z'))
    const umbra = shadowTube('moon', moon, 'umbra')
    expect(umbra[0]).toEqual([0, 1])
    const [x, radius] = umbra[1]!
    expect(1 + ((radius - 1) / x) * 5).toBeCloseTo(moon.umbra, 5)
    expect(moonDepth(moon)).toBe(2)
  })
  it('close before the Earth in a ring eclipse, and open again', () => {
    const tube = shadowTube('sun', shadowAt('sun', new Date('2027-02-06T16:00Z')), 'umbra')
    expect(tube).toHaveLength(3)
    expect(tube[1]![1]).toBe(0)
    expect(tube[1]![0]).toBeLessThan(0)
    expect(shadowTube('sun', shadowAt('sun', new Date('2027-08-02T10:07Z')), 'umbra')).toHaveLength(2)
  })
})
