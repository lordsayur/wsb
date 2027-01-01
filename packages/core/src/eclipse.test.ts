import { describe, expect, it } from 'vitest'
import {
  LAST_ECLIPSE_YEAR,
  comingEclipse,
  eclipsesOf,
  passesAround,
  shadowAt,
  stageAt,
  viewAt,
  type EclipseBody,
  type StageId,
} from './eclipse.ts'

const on = (body: EclipseBody, date: string) =>
  eclipsesOf(body).find(({ greatest }) => greatest.toISOString().startsWith(date))!
const minutesApart = (a: Date, b: string | Date) =>
  Math.abs(a.getTime() - new Date(b).getTime()) / 60_000
const stage = (item: ReturnType<typeof on>, id: StageId) =>
  item.stages.find((one) => one.id === id)!.at
const lasts = (item: ReturnType<typeof on>, a: StageId, b: StageId) =>
  minutesApart(stage(item, a), stage(item, b))

// eclipse.gsfc.nasa.gov, decade tables: kind and greatest eclipse in terrestrial time,
// some 70 seconds ahead of the clock in these years.
const NASA: [EclipseBody, string, string][] = [
  ['moon', '2026-03-03T11:34:52Z', 'total'],
  ['moon', '2026-08-28T04:14:04Z', 'partial'],
  ['moon', '2027-02-20T23:14:06Z', 'penumbral'],
  ['moon', '2027-07-18T16:04:09Z', 'penumbral'],
  ['moon', '2028-07-06T18:20:57Z', 'partial'],
  ['moon', '2028-12-31T16:53:15Z', 'total'],
  ['moon', '2029-12-20T22:43:12Z', 'total'],
  ['sun', '2026-02-17T12:13:05Z', 'annular'],
  ['sun', '2027-08-02T10:07:50Z', 'total'],
  ['sun', '2028-07-22T02:56:39Z', 'total'],
  ['sun', '2029-06-12T04:06:13Z', 'partial'],
]

describe('eclipses', () => {
  it.each(NASA)('the %s, %s: %s, as NASA has it', (body, greatest, kind) => {
    const item = on(body, greatest.slice(0, 10))
    expect(item.kind).toBe(kind)
    expect(minutesApart(item.greatest, new Date(Date.parse(greatest) - 70_000))).toBeLessThan(1)
  })

  it('has the stages in order, and as long as published', () => {
    for (const body of ['moon', 'sun'] as const) {
      for (const { stages } of eclipsesOf(body)) {
        const times = stages.map(({ at }) => at.getTime())
        expect(times).toEqual([...times].sort((a, b) => a - b))
      }
    }
    // NASA: 3h27m in the umbra, 58m whole; 2h21m; 3h29m.
    const march = on('moon', '2026-03-03')
    expect(Math.abs(lasts(march, 'partial', 'partialEnds') - 207)).toBeLessThan(2)
    expect(Math.abs(lasts(march, 'full', 'fullEnds') - 58)).toBeLessThan(2)
    expect(Math.abs(lasts(on('moon', '2028-07-06'), 'partial', 'partialEnds') - 141)).toBeLessThan(2)
    expect(Math.abs(lasts(on('moon', '2028-12-31'), 'partial', 'partialEnds') - 209)).toBeLessThan(2)
    // KASI: the shadow of 2 August 2027 meets the Earth at 7.30.00 and leaves the umbra at 11.49.44.
    const august = on('sun', '2027-08-02')
    expect(minutesApart(stage(august, 'begins'), '2027-08-02T07:30:00Z')).toBeLessThan(2)
    expect(minutesApart(stage(august, 'full'), '2027-08-02T08:23:16Z')).toBeLessThan(2)
    expect(minutesApart(stage(august, 'fullEnds'), '2027-08-02T11:49:44Z')).toBeLessThan(2)
  })

  it('knows what Brunei sees', () => {
    const july = on('sun', '2028-07-22').brunei!
    expect(july.covered).toBeCloseTo(0.47, 2)
    expect(minutesApart(july.from, '2028-07-22T08:48+08:00')).toBeLessThan(2)
    expect(minutesApart(july.best, '2028-07-22T10:02+08:00')).toBeLessThan(2)
    expect(minutesApart(july.to, '2028-07-22T11:23+08:00')).toBeLessThan(2)
    expect(on('sun', '2031-05-21').brunei!.covered).toBeCloseTo(0.81, 2)
    expect(on('sun', '2042-04-20').brunei!.covered).toBe(1)
    expect(on('sun', '2027-08-02').brunei).toBeNull()
    expect(on('moon', '2026-08-28').brunei).toBeNull()

    const newYear = on('moon', '2028-12-31')
    expect(newYear.brunei).toMatchObject({ covered: 1, clear: true })
    expect(newYear.brunei!.from).toEqual(stage(newYear, 'partial'))
    // The moon sets in the middle of this one.
    const setting = on('moon', '2029-12-20')
    expect(setting.brunei!.to < stage(setting, 'partialEnds')).toBe(true)
    expect(viewAt('moon', setting.brunei!.to).altitude).toBeCloseTo(0, 1)
    // Only the pale shadow: nothing plain to see.
    expect(on('moon', '2027-07-18').brunei).toMatchObject({ covered: 0, clear: false })
  })

  it('opens on the next plain one', () => {
    const next = comingEclipse(new Date('2027-01-01'))!
    expect(next.body).toBe('moon')
    expect(minutesApart(next.greatest, on('moon', '2028-07-06').greatest)).toBeLessThan(0.1)
    expect(comingEclipse(new Date('2028-07-08'))!.body).toBe('sun')
    expect(comingEclipse(new Date(`${LAST_ECLIPSE_YEAR + 1}-01-01`))).toBeNull()
  })

  it('lays the shadow on the right place of the Earth', () => {
    const at = on('sun', '2027-08-02').greatest
    const { up, side, pole, greenwich } = shadowAt('sun', at)
    // Where the axis meets the ground on the day side, turned into latitude and longitude.
    const ground = [-Math.sqrt(1 - up * up - side * side), up, side] as const
    const along = (v: readonly [number, number, number]) =>
      ground[0] * v[0] + ground[1] * v[1] + ground[2] * v[2]
    const east = [
      pole[1] * greenwich[2] - pole[2] * greenwich[1],
      pole[2] * greenwich[0] - pole[0] * greenwich[2],
      pole[0] * greenwich[1] - pole[1] * greenwich[0],
    ] as const
    const degrees = 180 / Math.PI
    expect(Math.abs(Math.asin(along(pole)) * degrees - 25.5)).toBeLessThan(0.3)
    expect(Math.abs(Math.atan2(along(east), along(greenwich)) * degrees - 33.2)).toBeLessThan(0.3)
  })

  it('tells the stage of a moment', () => {
    const item = on('moon', '2028-12-31')
    expect(stageAt(item, new Date('2028-12-31T00:00Z'))).toBeNull()
    for (const { id, at } of item.stages) expect(stageAt(item, at)).toBe(id === 'ends' ? null : id)
  })

  it('shows why the other months have none', () => {
    const passes = passesAround(on('moon', '2028-12-31'))
    expect(passes).toHaveLength(13)
    expect(passes[6]).toMatchObject({ eclipse: true })
    expect(Math.abs(passes[6]!.up)).toBeLessThan(1)
    // About half a year on there is one again; between them the moon goes wide of the shadow.
    expect(passes[0]!.eclipse || passes[12]!.eclipse).toBe(true)
    expect(Math.max(...passes.map(({ up }) => Math.abs(up)))).toBeGreaterThan(4)
    for (const { up, eclipse } of passes) expect(eclipse).toBe(Math.abs(up) < 1.65)
  })
})
