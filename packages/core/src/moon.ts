// specs/moon-sighting/spec.md — where the new crescent stands over Brunei, and
// whether it can be seen. Its own entry, `@wsb/core/moon`: it is the only part that
// needs an astronomy library, so the shells that never show it never bundle one.
import {
  AngleBetween,
  Body,
  Equator,
  Horizon,
  Illumination,
  Observer,
  SearchMoonPhase,
  SearchRiseSet,
} from 'astronomy-engine'
// Through the index: entering its import cycle at `calendar.ts` leaves the index half loaded.
import {
  MIN_ALTITUDE,
  MIN_ELONGATION,
  SIGHTED_MONTHS,
  applySightings,
  daysBetween,
  sightingDate,
  type HijriMonth,
  shiftDate,
  type District,
} from './index.ts'

export const SIGHTING_SITE_IDS = [
  'tanjungBatu',
  'bukitAgok',
  'bukitAmbog',
  'bukitLumut',
] as const
export type SightingSiteId = (typeof SIGHTING_SITE_IDS)[number]

/**
 * Latitude and longitude. Bukit Agok and Bukit Ambog are from OpenStreetMap; the
 * other two are placed by hand, good to a few kilometres, which moves the crescent by
 * less than 0.05° and sunset by seconds.
 */
const SITES: Readonly<Record<SightingSiteId, readonly [number, number]>> = {
  tanjungBatu: [5.04, 115.06],
  bukitAgok: [4.913, 114.792],
  bukitAmbog: [4.809, 114.667],
  bukitLumut: [4.66, 114.44],
}

export const DISTRICT_SITE: Readonly<Record<District, SightingSiteId>> = {
  bruneiMuara: 'tanjungBatu',
  tutong: 'bukitAmbog',
  belait: 'bukitLumut',
}

export const isSightingSite = (value: unknown): value is SightingSiteId =>
  (SIGHTING_SITE_IDS as readonly unknown[]).includes(value)

const observer = (site: SightingSiteId) => new Observer(...SITES[site], 0)

/** A place in the sky, in degrees: up from the horizon, and round from north by east. */
export interface SkyPoint {
  altitude: number
  azimuth: number
}

export interface Sky {
  sun: SkyPoint
  moon: SkyPoint
  /** Degrees between the two, as seen from the site. */
  elongation: number
  /** Share of the moon's disc that is lit, 0..1. */
  lit: number
  /** Where the lit edge points: degrees clockwise from straight up. */
  tilt: number
}

const RAD = Math.PI / 180

/** The sky over a site at one moment, as the eye has it: bent by the air. */
export function skyAt(site: SightingSiteId, at: Date): Sky {
  const place = observer(site)
  const look = (body: Body) => {
    const seen = Equator(body, at, place, true, true)
    const { altitude, azimuth } = Horizon(at, place, seen.ra, seen.dec, 'normal')
    return { point: { altitude, azimuth }, vector: seen.vec }
  }
  const sun = look(Body.Sun)
  const moon = look(Body.Moon)
  const turn = (sun.point.azimuth - moon.point.azimuth) * RAD
  const sunUp = sun.point.altitude * RAD
  const moonUp = moon.point.altitude * RAD
  return {
    sun: sun.point,
    moon: moon.point,
    elongation: AngleBetween(sun.vector, moon.vector),
    lit: Illumination(Body.Moon, at).phase_fraction,
    tilt:
      Math.atan2(
        Math.sin(turn) * Math.cos(sunUp),
        Math.cos(moonUp) * Math.sin(sunUp) -
          Math.sin(moonUp) * Math.cos(sunUp) * Math.cos(turn),
      ) / RAD,
  }
}

export interface Evening {
  site: SightingSiteId
  date: string
  sunset: Date
  moonset: Date
  /** Minutes the moon stays up after the sun; negative when it sets first. */
  minutesUp: number
  /** The sky at sunset. */
  sky: Sky
  highEnough: boolean
  farEnough: boolean
}

/** Only for the days around a new moon, when the two set within hours of each other. */
export function eveningAt(site: SightingSiteId, date: string): Evening {
  const place = observer(site)
  const noon = new Date(`${date}T12:00:00+08:00`)
  const sunset = SearchRiseSet(Body.Sun, place, -1, noon, 1)!.date
  const moonset = SearchRiseSet(Body.Moon, place, -1, noon, 1.5)!.date
  const sky = skyAt(site, sunset)
  return {
    site,
    date,
    sunset,
    moonset,
    // Between the two as printed, to the minute.
    minutesUp: Math.round(moonset.getTime() / 60_000) - Math.round(sunset.getTime() / 60_000),
    sky,
    highEnough: sky.moon.altitude >= MIN_ALTITUDE,
    farEnough: sky.elongation >= MIN_ELONGATION,
  }
}

/** The years the page offers. */
export const FIRST_MOON_YEAR = 1440
export const LAST_MOON_YEAR = 1500

const DAY = 86_400_000
const SYNODIC_DAYS = 29.530588853
/** Syawal 1447: its new moon was on 19 March 2026, 9.24 in the morning. */
const ANCHOR = { index: 1447 * 12 + 10, at: Date.parse('2026-03-19T09:24:00+08:00') }

const indexOf = ({ year, month }: { year: number; month: number }) => year * 12 + month
const fromIndex = (index: number) => ({
  year: Math.floor((index - 1) / 12),
  month: ((index - 1) % 12) + 1,
})

/** The new moon (ijtimak) that a Hijri month follows. */
export function conjunctionOf(target: { year: number; month: number }): Date {
  const mean = ANCHOR.at + (indexOf(target) - ANCHOR.index) * SYNODIC_DAYS * DAY
  // The true one is less than a day from the mean.
  return SearchMoonPhase(0, new Date(mean - 2 * DAY), 4)!.date
}

const bruneiDate = (at: Date) => new Date(at.getTime() + 8 * 3_600_000).toISOString().slice(0, 10)

const eveningsOn = (date: string) => SIGHTING_SITE_IDS.map((site) => eveningAt(site, date))

/** Seen from one of the sites is seen. */
const isVisible = (evenings: readonly Evening[], conjunction: Date) =>
  evenings.some(
    ({ highEnough, farEnough, sunset }) => highEnough && farEnough && sunset > conjunction,
  )

/** The start the criterion alone gives. */
export function calculatedStart(target: { year: number; month: number }): string {
  const conjunction = conjunctionOf(target)
  const first = bruneiDate(conjunction)
  // The moon gains some 12° a day: it is seen by the third evening at the latest.
  const wait = [0, 1, 2].find((days) =>
    isVisible(eveningsOn(shiftDate(first, days)), conjunction),
  )
  return shiftDate(first, (wait ?? 2) + 1)
}

export interface MoonForecast {
  year: number
  month: number
  conjunction: Date
  /** The evening the crescent is looked for: the 29th of the month before. */
  evening: string
  /** That evening at every site. */
  sites: Evening[]
  /** Whether the criterion is met at one of them. */
  visible: boolean
  start: string
  /** What the start rests on: an announcement, the Taqwim, or this calculation. */
  basis: 'announced' | 'taqwim' | 'calculated'
  /** The recorded announcement; null without one. */
  moonSeen: boolean | null
  /** Its start still waits for the announcement of a sighting. */
  tentative: boolean
}

export function moonForecast(
  target: { year: number; month: number },
  hijriMonths: readonly HijriMonth[],
  today: string,
): MoonForecast {
  const months = applySightings(hijriMonths)
  const index = indexOf(target)
  const known = months.find((month) => indexOf(month) === index)
  const conjunction = conjunctionOf(target)
  const evening =
    sightingDate(months, target) ?? shiftDate(calculatedStart(fromIndex(index - 1)), 28)
  const sites = eveningsOn(evening)
  const visible = isVisible(sites, conjunction)
  const start = known?.start ?? shiftDate(evening, visible ? 1 : 2)
  const moonSeen = known?.moonSeen ?? null
  return {
    ...fromIndex(index),
    conjunction,
    evening,
    sites,
    visible,
    start,
    basis: moonSeen !== null ? 'announced' : known ? 'taqwim' : 'calculated',
    moonSeen,
    tentative: SIGHTED_MONTHS.includes(target.month) && moonSeen === null && start > today,
  }
}

/** The next Hijri month to start, also where the calendar is not known. */
export function comingMonth(
  hijriMonths: readonly HijriMonth[],
  today: string,
): { year: number; month: number } {
  const months = applySightings(hijriMonths)
  const at = months.findIndex(({ start }) => start > today)
  // With the running month known too, the one after it is surely the next.
  if (at > 0) return { year: months[at]!.year, month: months[at]!.month }
  const passed = daysBetween(bruneiDate(new Date(ANCHOR.at)), today) / SYNODIC_DAYS
  let index = ANCHOR.index + Math.floor(passed) - 1
  while (calculatedStart(fromIndex(index)) <= today) index += 1
  return fromIndex(index)
}

/** The month `delta` after this one, kept within the years offered. */
export function stepMonth(from: { year: number; month: number }, delta: number) {
  const first = FIRST_MOON_YEAR * 12 + 1
  const last = LAST_MOON_YEAR * 12 + 12
  return fromIndex(Math.min(last, Math.max(first, indexOf(from) + delta)))
}
