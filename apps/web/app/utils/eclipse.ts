// specs/eclipses/spec.md — an eclipse in words, and the distances of its drawings. Core
// works out every figure; this only names, formats and places them.
import { bruneiNow, formatDate, formatNumber, formatShortDate, type TimeFormat } from '@wsb/core'
import {
  MOON_RADIUS,
  type Eclipse,
  type EclipseBody,
  type LocalView,
  type Pass,
  type Shadow,
  type StageId,
} from '@wsb/core/eclipse'
import { clockText, degrees, type MoonFact, type MoonFormat } from './moon'

export type EclipseFormat = MoonFormat & { timeFormat: TimeFormat }

/** The day of its greatest moment in Brunei, which also names it in the address. */
export const eclipseDate = ({ greatest }: Eclipse) => bruneiNow(greatest).date

export const kindText = ({ body, kind }: Eclipse, { t }: EclipseFormat) =>
  t(`eclipse.kind.${body}.${kind}`)

/** Cut off, so that only a whole disc reads as 100%. */
export const shareText = (share: number, locale: string) =>
  `${formatNumber(Math.floor(share * 100 + 1e-6), locale)}%`

/** A time, with its day where that is not the day of the eclipse itself. */
export function momentText(at: Date, item: Eclipse, format: EclipseFormat): string {
  const { date } = bruneiNow(at)
  const clock = clockText(at, format)
  return date === eclipseDate(item) ? clock : `${formatShortDate(date, format.locale)}, ${clock}`
}

/** What Brunei sees of it, in a sentence or two. */
export function bruneiText(item: Eclipse, format: EclipseFormat): string {
  const { t, locale } = format
  const { brunei, body } = item
  if (!brunei) return t('eclipse.brunei.none')
  if (!brunei.clear) return t(`eclipse.brunei.faint.${body}`)
  // Total or a ring only along a narrow path, which seldom crosses Brunei.
  const partly = body === 'sun' && item.kind !== 'partial' && brunei.covered < 0.9999
  const seen = t(`eclipse.brunei.clear.${body}`, {
    from: momentText(brunei.from, item, format),
    to: momentText(brunei.to, item, format),
    best: momentText(brunei.best, item, format),
    share: shareText(brunei.covered, locale),
  })
  return partly ? `${seen} ${t('eclipse.brunei.partly')}` : seen
}

export const optionText = (item: Eclipse, format: EclipseFormat) =>
  `${formatDate(eclipseDate(item), format.locale)}, ${format.t(`eclipse.short.${item.kind}`)}`

/** What is happening, for the stage it is in; null is before or after all of them. */
export function stageText(
  { body, kind, greatest }: Eclipse,
  stage: StageId | null,
  at: Date,
  { t }: EclipseFormat,
): string {
  if (!stage) return t(`eclipse.says.${body}.${at < greatest ? 'before' : 'after'}`)
  if (body === 'sun' && stage === 'full' && kind === 'annular') return t('eclipse.says.sun.ring')
  return t(`eclipse.says.${body}.${stage}`)
}

export interface StageJump {
  id: StageId | 'brunei'
  label: string
  time: string
  at: Date
}

export function toJumps(item: Eclipse, format: EclipseFormat): StageJump[] {
  const jump = (id: StageJump['id'], at: Date): StageJump => ({
    id,
    label: format.t(id === 'brunei' ? 'eclipse.stage.brunei' : `eclipse.stage.${item.body}.${id}`),
    time: momentText(at, item, format),
    at,
  })
  const jumps = item.stages.map(({ id, at }) => jump(id, at))
  // The moon looks the same from everywhere; the sun is covered at another time in each place.
  if (item.body === 'sun' && item.brunei) jumps.push(jump('brunei', item.brunei.best))
  return jumps.sort((a, b) => a.at.getTime() - b.at.getTime())
}

export function toViewFacts(view: LocalView, body: EclipseBody, { t, locale }: EclipseFormat): MoonFact[] {
  const up = view.altitude > 0
  return [
    {
      id: 'covered',
      label: t(`eclipse.covered.${body}`),
      value: up ? shareText(view.covered, locale) : '–',
    },
    {
      id: 'height',
      label: t('eclipse.height'),
      value: up ? degrees(view.altitude, locale) : t('moon.below'),
    },
  ]
}

const EARTH_KM = 6371

/** How far one full or new moon misses, or that it does not. */
export function passText(pass: Pass, body: EclipseBody, { t, locale }: EclipseFormat): string {
  const km = formatNumber(Math.round((Math.abs(pass.up) * EARTH_KM) / 100) * 100, locale)
  const way = t(`eclipse.why.${body}.${pass.up < 0 ? 'below' : 'above'}`, {
    date: formatDate(bruneiNow(pass.at).date, locale),
    km,
  })
  return `${way} ${t(pass.eclipse ? 'eclipse.why.hit' : 'eclipse.why.miss')}`
}

// --- The drawings, in Earth radii. Sunlight runs along x, from left to right. ---

export const ECLIPSE_VIEWS = ['side', 'along', 'close'] as const
export type EclipseView = (typeof ECLIPSE_VIEWS)[number]

/** Shortened: the moon is really 60 Earth radii away, and the sun 23,500. */
export const SUN_BALL = { moon: { x: -6.4, radius: 1.1 }, sun: { x: -8.6, radius: 1.1 } } as const
export const MOON_X = { moon: 5, sun: -4.5 } as const
/** The Earth's shadow is drawn a little past the moon; the moon's, past an Earth it misses. */
const shadowEnd = (body: EclipseBody, { up, side }: Shadow) =>
  body === 'moon' ? 7 : Math.hypot(up, side) < 1 ? 0 : 1.6
/** The sun's own umbra on the Earth is a speck; it is drawn at least this wide. */
export const LEAST_SPOT = 0.03

/** The moon's place. In an eclipse of the sun it stands on the axis of its own shadow. */
export const moonPlace = (body: EclipseBody, { up, side }: Shadow) =>
  [MOON_X[body], up, side] as const

/**
 * A shadow as a tube of changing width: pairs of a place along x and a radius. The
 * umbra of a ring eclipse closes to a point and opens again.
 */
export function shadowTube(
  body: EclipseBody,
  shadow: Shadow,
  which: 'umbra' | 'penumbra',
): (readonly [x: number, radius: number])[] {
  const [from, start, falls] =
    body === 'moon' ? [0, 1, MOON_X.moon] : [MOON_X.sun, MOON_RADIUS, 0]
  const end = shadowEnd(body, shadow)
  const slope = (shadow[which] - start) / (falls - from)
  const at = (x: number) => start + slope * (x - from)
  const tip = from - start / slope
  const points: (readonly [number, number])[] = [[from, start]]
  if (slope < 0 && tip < end) points.push([tip, 0])
  points.push([end, Math.abs(at(end))])
  return points
}

/** How deep the moon is in the Earth's shadow, for colouring it: 0 out, 1 pale, 2 dark. */
export function moonDepth({ up, side, umbra, penumbra }: Shadow): 0 | 1 | 2 {
  const off = Math.hypot(up, side)
  return off < umbra ? 2 : off < penumbra ? 1 : 0
}
