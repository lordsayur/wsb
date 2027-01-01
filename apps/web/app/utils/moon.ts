// specs/moon-sighting/spec.md — the forecast, display-ready, and the geometry of its
// drawings. Core works out every figure; this only names, formats and places them.
import {
  HIJRI_MONTHS,
  MIN_ALTITUDE,
  MIN_ELONGATION,
  bruneiNow,
  durationParts,
  formatDate,
  formatHijriParts,
  formatNumber,
  formatTime,
  formatWeekday,
  hijriMonthLabel,
  type MoonWatch,
  type TimeFormat,
} from '@wsb/core'
import type { Evening, MoonForecast, Sky, SightingSiteId } from '@wsb/core/moon'
import type { Translate } from './importantDates'

export interface MoonFormat {
  t: Translate
  locale: string
  timeFormat: TimeFormat
}

/** One decimal, cut off: what is short of the criterion never reads as enough. */
export const degrees = (value: number, locale: string) =>
  `${formatNumber(Math.trunc(value * 10) / 10, locale, 1)}°`

export const heightText = (altitude: number, { t, locale }: MoonFormat) =>
  altitude < 0 ? t('moon.below') : degrees(altitude, locale)

/** To the nearest minute, as the official tables print it. */
export const clockText = (at: Date, { locale, timeFormat }: MoonFormat) =>
  formatTime(bruneiNow(new Date(at.getTime() + 30_000)).minutes, locale, timeFormat)

export const longDay = (date: string, locale: string) =>
  `${formatWeekday(date, locale)}, ${formatDate(date, locale)}`

function durationText(minutes: number, { t, locale }: MoonFormat): string {
  const { hours, minutes: rest } = durationParts(minutes * 60)
  const params = { hours: formatNumber(hours, locale), minutes: formatNumber(rest, locale) }
  return t(hours ? 'duration.hoursMinutes' : 'duration.minutes', params)
}

export const hijriMonthNames = (locale: string) =>
  HIJRI_MONTHS.map((_, i) => hijriMonthName({ year: 1448, month: i + 1 }, locale).month)

export const hijriMonthName = (target: { year: number; month: number }, locale: string) =>
  formatHijriParts('2027-01-01', locale, `1 ${hijriMonthLabel(target)}`)

export const monthTitle = (target: { year: number; month: number }, locale: string) => {
  const { month, year } = hijriMonthName(target, locale)
  return `${month} ${year}`
}

/** `1448-8` in the address; null for anything else, or a year not offered. */
export function parseHijriMonth(
  text: string | null,
  first: number,
  last: number,
): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{1,2})$/.exec(text ?? '')
  if (!match) return null
  const [year, month] = [Number(match[1]), Number(match[2])]
  return year >= first && year <= last && month >= 1 && month <= 12 ? { year, month } : null
}

export interface MoonAnswer {
  title: string
  starts: string
  basis: string
  /** What was announced, or what to expect, and why. */
  verdict: string
  reason: string
}

const reasonOf = ({ sky, highEnough, farEnough }: Evening) =>
  sky.moon.altitude < 0
    ? 'sets'
    : highEnough
      ? farEnough
        ? 'visible'
        : 'close'
      : farEnough
        ? 'low'
        : 'both'

export function toMoonAnswer(
  forecast: MoonForecast,
  site: SightingSiteId,
  { t, locale }: MoonFormat,
): MoonAnswer {
  const { visible, sites, moonSeen } = forecast
  const evening = sites.find((item) => item.site === site)!
  const verdict = t(`moon.verdict.${visible ? 'visible' : 'hidden'}`, {
    date: longDay(forecast.evening, locale),
  })
  return {
    title: monthTitle(forecast, locale),
    starts: t('moon.starts', { date: longDay(forecast.start, locale) }),
    basis: t(`moon.basis.${forecast.tentative ? 'tentative' : forecast.basis}`),
    verdict:
      moonSeen === null
        ? verdict
        : `${t(`moon.announced.${moonSeen ? 'seen' : 'unseen'}`)} ${verdict}`,
    reason: t(`moon.reason.${visible ? 'visible' : reasonOf(evening)}`),
  }
}

export interface MoonFact {
  id: string
  label: string
  value: string
  /** The criterion it is held against, and whether it is met. */
  needs?: string
  met?: boolean
}

/** Height and distance at sunset against the criterion. */
export function toCriterionFacts(evening: Evening, format: MoonFormat): MoonFact[] {
  const { t, locale } = format
  const needs = (value: number) => t('moon.needs', { value: degrees(value, locale) })
  return [
    {
      id: 'height',
      label: t('moon.height'),
      value: heightText(evening.sky.moon.altitude, format),
      needs: needs(MIN_ALTITUDE),
      met: evening.highEnough,
    },
    {
      id: 'distance',
      label: t('moon.distance'),
      value: degrees(evening.sky.elongation, locale),
      needs: needs(MIN_ELONGATION),
      met: evening.farEnough,
    },
  ]
}

/** The new moon and the moon's age; no age while it is still to come at sunset. */
export function toIjtimakFacts(
  forecast: MoonForecast,
  evening: Evening,
  format: MoonFormat,
): MoonFact[] {
  const { t, locale } = format
  const age = Math.round((evening.sunset.getTime() - forecast.conjunction.getTime()) / 60_000)
  const date = bruneiNow(forecast.conjunction).date
  return [
    {
      id: 'ijtimak',
      label: t('moon.ijtimak'),
      value: `${formatDate(date, locale)}, ${clockText(forecast.conjunction, format)}`,
    },
    ...(age > 0 ? [{ id: 'age', label: t('moon.age'), value: durationText(age, format) }] : []),
  ]
}

export interface MoonSiteItem {
  id: SightingSiteId
  name: string
  met: boolean
  verdict: string
  facts: MoonFact[]
}

export function toSiteItems(sites: readonly Evening[], format: MoonFormat): MoonSiteItem[] {
  const { t, locale } = format
  return sites.map((evening) => {
    const met = evening.highEnough && evening.farEnough
    return {
      id: evening.site,
      name: t(`moon.sites.${evening.site}`),
      met,
      verdict: t(met ? 'moon.met' : 'moon.unmet'),
      facts: [
        { id: 'sunset', label: t('moon.sim.sunset'), value: clockText(evening.sunset, format) },
        { id: 'moonset', label: t('moon.sim.moonset'), value: clockText(evening.moonset, format) },
        {
          id: 'height',
          label: t('moon.sim.height'),
          value: heightText(evening.sky.moon.altitude, format),
        },
        {
          id: 'distance',
          label: t('moon.sim.distance'),
          value: degrees(evening.sky.elongation, locale),
        },
        {
          id: 'up',
          label: t('moon.minutesUp'),
          value: evening.minutesUp > 0 ? durationText(evening.minutesUp, format) : t('moon.below'),
        },
      ],
    }
  })
}

/** How near the evening is, in words. */
export function whenText({ days, evening }: MoonWatch, { t, locale }: MoonFormat): string {
  const date = longDay(evening, locale)
  if (days < 0) return t('moon.when.over', { date })
  if (days === 0) return t('moon.when.today', { date })
  if (days === 1) return t('moon.when.tomorrow', { date })
  return t('moon.when.days', { count: formatNumber(days, locale), date })
}

// --- The drawings ---

export const SKY = { width: 360, height: 220, horizon: 176 } as const

/** What stands still while the time moves: the middle of the view and its height. */
export interface SkyFrame {
  azimuth: number
  /** Degrees from the horizon to the top edge. */
  span: number
}

/** Room for the evening's sky from `lead` degrees before sunset. */
export const skyFrame = ({ sun, moon }: Sky, lead = 0): SkyFrame => ({
  azimuth: (sun.azimuth + moon.azimuth) / 2,
  span: Math.max(12, moon.altitude + lead + 3),
})

/** For a view that shows only the lower part of the sky, as on Home. */
export const lowSkyFrame = (sky: Sky): SkyFrame => ({
  ...skyFrame(sky),
  span: Math.max(12, sky.moon.altitude * 2.3),
})

export function skyPlace(
  point: { altitude: number; azimuth: number },
  { azimuth, span }: SkyFrame,
): { x: number; y: number } {
  const scale = SKY.horizon / span
  return {
    x: SKY.width / 2 + (point.azimuth - azimuth) * scale,
    y: SKY.horizon - point.altitude * scale,
  }
}

const COMPASS = { sw: 225, wsw: 247.5, w: 270, wnw: 292.5, nw: 315 } as const

/** The compass points whose names fit in the view. */
export const compassIn = (frame: SkyFrame) =>
  (Object.keys(COMPASS) as (keyof typeof COMPASS)[])
    .map((id) => ({ id, x: skyPlace({ altitude: 0, azimuth: COMPASS[id] }, frame).x }))
    .filter(({ x }) => x > 45 && x < SKY.width - 45)

/**
 * The lit part of a disc of radius `r` round 0,0, its lit edge up. Never thinner than
 * `least`, or a new crescent would not show at all.
 */
export function crescentPath(lit: number, r: number, least: number): string {
  const share = Math.max(lit, least / (2 * r))
  const inner = r * (1 - 2 * share)
  return `M${-r} 0A${r} ${r} 0 0 1 ${r} 0A${r} ${Math.abs(inner).toFixed(2)} 0 0 ${inner < 0 ? 1 : 0} ${-r} 0Z`
}

type Rgb = readonly [number, number, number]
/** The sky by the sun's height: its top, and just over the horizon. */
const SKY_STOPS: readonly (readonly [altitude: number, top: Rgb, low: Rgb])[] = [
  [-14, [10, 18, 38], [26, 39, 64]],
  [-6, [22, 40, 74], [150, 84, 70]],
  [0, [58, 88, 140], [226, 148, 92]],
  [8, [74, 124, 178], [214, 196, 158]],
]

export function skyColours(sunAltitude: number): { top: string; low: string } {
  const at = Math.min(8, Math.max(-14, sunAltitude))
  const index = Math.max(1, SKY_STOPS.findIndex(([altitude]) => altitude >= at))
  const [from, to] = [SKY_STOPS[index - 1]!, SKY_STOPS[index]!]
  const share = (at - from[0]) / (to[0] - from[0])
  const mix = (a: Rgb, b: Rgb) =>
    `rgb(${a.map((value, i) => Math.round(value + (b[i]! - value) * share)).join(' ')})`
  return { top: mix(from[1], to[1]), low: mix(from[2], to[2]) }
}
