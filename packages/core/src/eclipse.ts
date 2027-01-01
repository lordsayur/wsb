// specs/eclipses/spec.md — eclipses of the moon and the sun: when they are, how the
// shadows lie, and what Brunei sees. Its own entry, `@wsb/core/eclipse`, for the same
// reason as `moon.ts`: no other shell bundles the astronomy library.
import {
  Body,
  GeoMoon,
  GeoVector,
  KM_PER_AU,
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  Observer,
  ObserverVector,
  Refraction,
  RotateVector,
  Rotation_ECL_EQJ,
  Rotation_EQD_EQJ,
  SearchGlobalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonPhase,
  SiderealTime,
  Vector,
  type AstroTime,
} from 'astronomy-engine'

export const ECLIPSE_BODIES = ['moon', 'sun'] as const
export type EclipseBody = (typeof ECLIPSE_BODIES)[number]
export const isEclipseBody = (value: unknown): value is EclipseBody =>
  (ECLIPSE_BODIES as readonly unknown[]).includes(value)

export type EclipseKind = 'total' | 'annular' | 'partial' | 'penumbral'

/**
 * In order of time. `full` is the moon whole in the umbra, or the sun's umbra on the
 * Earth; `partial` is the moon touching the umbra, which an eclipse of the sun has not.
 */
export type StageId =
  | 'begins'
  | 'partial'
  | 'full'
  | 'greatest'
  | 'fullEnds'
  | 'partialEnds'
  | 'ends'

export interface Stage {
  id: StageId
  at: Date
}

/** What Brunei sees of one, while the moon or the sun is above its horizon. */
export interface LocalEclipse {
  from: Date
  to: Date
  /** When most is covered there. */
  best: Date
  /** Share of the disc covered then, 0..1. */
  covered: number
  /** Plain to the eye: not only the pale shadow, nor a mere nick. */
  clear: boolean
}

export interface Eclipse {
  body: EclipseBody
  kind: EclipseKind
  greatest: Date
  stages: Stage[]
  /** Null when nothing of it can be seen from Brunei. */
  brunei: LocalEclipse | null
}

/** The years the page offers. */
export const FIRST_ECLIPSE_YEAR = 2026
export const LAST_ECLIPSE_YEAR = 2050

// --- Vectors, in the axes of J2000 unless said otherwise ---

/** Right angles to one another: away from the sun, up (ecliptic north), and across. */
export type Vec3 = readonly [number, number, number]

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const size = (a: Vec3) => Math.sqrt(dot(a, a))
const unit = (a: Vec3) => times(a, 1 / size(a))
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
/** What is left of `a` at right angles to the unit vector `axis`. */
const across = (a: Vec3, axis: Vec3) => minus(a, times(axis, dot(a, axis)))
const plain = ({ x, y, z }: Vector): Vec3 => [x, y, z]

/** Kilometres. The Earth's shadow is that of a slightly larger ball: its air is dark too. */
const EARTH = 6371
const EARTH_SHADOW = 6459
const MOON = 1737.4
const SUN = 695_700
const BRUNEI = new Observer(4.9, 114.94, 0)
export const BRUNEI_PLACE = { latitude: BRUNEI.latitude, longitude: BRUNEI.longitude }

/** The moon's radius, in Earth radii. */
export const MOON_RADIUS = MOON / EARTH

const sunAt = (at: Date | AstroTime) => times(plain(GeoVector(Body.Sun, at, true)), KM_PER_AU)
const moonAt = (at: Date | AstroTime) => times(plain(GeoMoon(at)), KM_PER_AU)

const NORTH = plain(RotateVector(Rotation_ECL_EQJ(), new Vector(0, 0, 1, null as never)))

export interface Shadow {
  /**
   * In Earth radii and at right angles to the sunlight: where the moon stands from the
   * axis of the Earth's shadow, or the axis of the moon's shadow from the Earth's centre.
   */
  up: number
  side: number
  /** Radii of the dark and the pale shadow where they fall. A ring eclipse's umbra ends
   *  before it gets there: its radius is negative. */
  umbra: number
  penumbra: number
  /** Where the North Pole and Greenwich's equator point, as away / up / across. */
  pole: Vec3
  greenwich: Vec3
}

/** The axis of the shadow, and what lies off it, in kilometres. */
function shade(body: EclipseBody, at: Date) {
  const sun = sunAt(at)
  const moon = moonAt(at)
  const from = body === 'moon' ? times(sun, -1) : minus(moon, sun)
  const light = size(from)
  const axis = times(from, 1 / light)
  const ball = body === 'moon' ? EARTH_SHADOW : MOON
  // From what casts the shadow to where it falls, along the axis.
  const reach = Math.abs(dot(moon, axis))
  return {
    sun,
    moon,
    axis,
    reach,
    off: across(moon, axis),
    umbra: ball - (reach * (SUN - ball)) / light,
    penumbra: ball + (reach * (SUN + ball)) / light,
  }
}

/** How the shadow lies at one moment, for a drawing true to size across the sunlight. */
export function shadowAt(body: EclipseBody, at: Date): Shadow {
  const { axis, off, umbra, penumbra } = shade(body, at)
  const up = unit(across(NORTH, axis))
  const side = cross(axis, up)
  const turn = (SiderealTime(at) * Math.PI) / 12
  const toScene = Rotation_EQD_EQJ(at)
  const seen = (x: number, y: number, z: number): Vec3 => {
    const v = plain(RotateVector(toScene, new Vector(x, y, z, GeoMoon(at).t)))
    return [dot(v, axis), dot(v, up), dot(v, side)]
  }
  return {
    up: dot(off, up) / EARTH,
    side: dot(off, side) / EARTH,
    umbra: umbra / EARTH,
    penumbra: penumbra / EARTH,
    pole: seen(0, 0, 1),
    greenwich: seen(Math.cos(turn), Math.sin(turn), 0),
  }
}

// --- From Brunei ---

/** The disc of the moon or the sun as Brunei has it, up being up; its radius is 1. */
export interface LocalView {
  /** Degrees above the horizon. */
  altitude: number
  /** What covers it: the Earth's umbra over the moon, or the moon over the sun. */
  cover: { x: number; y: number; radius: number }
  /** The pale shadow round the umbra; an eclipse of the sun has none. */
  penumbra: number | null
  /** Share of the disc covered, 0..1. */
  covered: number
}

/** The share of a disc of radius 1 under another of radius `r`, `d` away. */
function overlap(d: number, r: number): number {
  if (r <= 0 || d >= 1 + r) return 0
  if (d <= Math.abs(1 - r)) return Math.min(1, r * r)
  const a = Math.acos((d * d + 1 - r * r) / (2 * d))
  const b = Math.acos((d * d + r * r - 1) / (2 * d * r))
  return (a - Math.sin(2 * a) / 2 + r * r * (b - Math.sin(2 * b) / 2)) / Math.PI
}

export function viewAt(body: EclipseBody, at: Date): LocalView {
  const { sun, moon, axis, reach, umbra, penumbra } = shade(body, at)
  const place = times(plain(ObserverVector(at, BRUNEI, false)), KM_PER_AU)
  const [disc, other] =
    body === 'moon' ? [moon, times(axis, reach)] : [sun, moon]
  const look = minus(disc, place)
  const ahead = unit(look)
  const zenith = unit(place)
  const up = unit(across(zenith, ahead))
  const right = cross(ahead, up)
  const toOther = minus(other, place)
  const radius = (body === 'moon' ? MOON : SUN) / size(look)
  const offset = unit(toOther)
  const x = dot(offset, right) / radius
  const y = dot(offset, up) / radius
  const cover = (body === 'moon' ? umbra : MOON) / size(toOther) / radius
  const geometric = (Math.asin(dot(ahead, zenith)) * 180) / Math.PI
  return {
    altitude: geometric + Refraction('normal', geometric),
    cover: { x, y, radius: cover },
    penumbra: body === 'moon' ? penumbra / size(toOther) / radius : null,
    covered: overlap(Math.hypot(x, y), cover),
  }
}

// --- Finding them ---

const MINUTE = 60_000
const shiftBy = (at: Date, minutes: number) => new Date(at.getTime() + minutes * MINUTE)

/** The moment between a true and a false one when `test` turns, to the second. */
function turning(yes: Date, no: Date, test: (at: Date) => boolean): Date {
  let [a, b] = [yes.getTime(), no.getTime()]
  while (Math.abs(a - b) > 1000) {
    const middle = (a + b) / 2
    if (test(new Date(middle))) a = middle
    else b = middle
  }
  return new Date(a)
}

/** An eclipse is over within this many minutes of its greatest. */
const HALF = 240

function stagesOf(body: EclipseBody, kind: EclipseKind, greatest: Date): Stage[] {
  const near = (limit: (shadow: ReturnType<typeof shade>) => number) => (at: Date) => {
    const now = shade(body, at)
    return size(now.off) < limit(now)
  }
  // Each holds from its beginning to its end; the widest comes first.
  const spans: [StageId, StageId, (at: Date) => boolean][] = [
    body === 'moon'
      ? ['begins', 'ends', near(({ penumbra }) => penumbra + MOON)]
      : ['begins', 'ends', near(({ penumbra }) => EARTH + penumbra)],
  ]
  if (body === 'moon' && kind !== 'penumbral') {
    spans.push(['partial', 'partialEnds', near(({ umbra }) => umbra + MOON)])
  }
  if (kind === 'total' || kind === 'annular') {
    spans.push([
      'full',
      'fullEnds',
      near(({ umbra }) => (body === 'moon' ? umbra - MOON : EARTH + Math.abs(umbra))),
    ])
  }
  const edge = (test: (at: Date) => boolean, side: number) =>
    turning(greatest, shiftBy(greatest, side * HALF), test)
  return [
    ...spans.map(([id, , test]) => ({ id, at: edge(test, -1) })),
    { id: 'greatest' as const, at: greatest },
    ...spans.reverse().map(([, id, test]) => ({ id, at: edge(test, 1) })),
  ]
}

/** Less than this is hard to notice. */
const CLEAR = 0.03
/** Minutes between looks; the edges are then found to the second. */
const STEP = 10

function fromBrunei(body: EclipseBody, kind: EclipseKind, stages: Stage[]): LocalEclipse | null {
  const pale = kind === 'penumbral'
  const at = (id: StageId) => stages.find((stage) => stage.id === id)?.at
  const first = (!pale && at('partial')) || at('begins')!
  const last = (!pale && at('partialEnds')) || at('ends')!
  const seen = (time: Date) => {
    const view = viewAt(body, time)
    return view.altitude > 0 && (body === 'moon' || view.covered > 0)
  }
  const looks: Date[] = []
  for (let time = first; time < last; time = shiftBy(time, STEP)) looks.push(time)
  looks.push(last)
  const start = looks.findIndex(seen)
  if (start < 0) return null
  const end = looks.length - 1 - [...looks].reverse().findIndex(seen)
  const from = start === 0 ? looks[0]! : turning(looks[start]!, looks[start - 1]!, seen)
  const to = end === looks.length - 1 ? last : turning(looks[end]!, looks[end + 1]!, seen)
  // Nearest the middle of what covers it: there is one such moment.
  const apart = (time: number) => {
    const { cover } = viewAt(body, new Date(time))
    return Math.hypot(cover.x, cover.y)
  }
  let [a, b] = [from.getTime(), to.getTime()]
  while (b - a > 1000) {
    const third = (b - a) / 3
    if (apart(a + third) < apart(b - third)) b -= third
    else a += third
  }
  const best = new Date((a + b) / 2)
  const { covered } = viewAt(body, best)
  return { from, to, best, covered, clear: covered >= CLEAR }
}

const describe = (body: EclipseBody, kind: EclipseKind, greatest: Date): Eclipse => {
  const stages = stagesOf(body, kind, greatest)
  return { body, kind, greatest, stages, brunei: fromBrunei(body, kind, stages) }
}

const END = new Date(Date.UTC(LAST_ECLIPSE_YEAR + 1, 0, 1))

/** One after another from `start`, each worked out only when asked for. */
function* eclipsesFrom(body: EclipseBody, start: Date): Generator<Eclipse> {
  const [search, next] =
    body === 'moon'
      ? [SearchLunarEclipse, NextLunarEclipse]
      : [SearchGlobalSolarEclipse, NextGlobalSolarEclipse]
  for (let item = search(start); item.peak.date < END; item = next(item.peak)) {
    yield describe(body, item.kind as EclipseKind, item.peak.date)
  }
}

const known = new Map<EclipseBody, Eclipse[]>()

/** Every eclipse of the moon or the sun in the years offered, anywhere on Earth. */
export function eclipsesOf(body: EclipseBody): readonly Eclipse[] {
  let list = known.get(body)
  if (!list) {
    list = [...eclipsesFrom(body, new Date(Date.UTC(FIRST_ECLIPSE_YEAR, 0, 1)))]
    known.set(body, list)
  }
  return list
}

/** The next eclipse Brunei sees plainly, of either body; null past the years offered. */
export function comingEclipse(now: Date): Eclipse | null {
  const first = (body: EclipseBody) => {
    for (const item of eclipsesFrom(body, shiftBy(now, -HALF))) {
      if (item.brunei?.clear && item.brunei.to > now) return item
    }
    return null
  }
  const [moon, sun] = [first('moon'), first('sun')]
  return moon && sun ? (moon.greatest < sun.greatest ? moon : sun) : (moon ?? sun)
}

/** The stage an eclipse is in: the last to have begun; null before and after it. */
export function stageAt({ stages }: Eclipse, at: Date): StageId | null {
  // To the minute, as the times are shown.
  const passed = stages.filter((stage) => stage.at.getTime() <= at.getTime() + MINUTE / 2)
  const last = passed.at(-1)
  return !last || last.id === 'ends' ? null : last.id
}

// --- Why not every month ---

export interface Pass {
  at: Date
  /** Earth radii the moon stands above (or below) the shadow's axis. */
  up: number
  /** On its way north through its orbit. */
  rising: boolean
  eclipse: boolean
}

/** The full or new moons of the half year either side of an eclipse, this one in the middle. */
export function passesAround({ body, greatest }: Eclipse): Pass[] {
  const list = eclipsesOf(body)
  return Array.from({ length: 13 }, (_, i) => {
    const near = shiftBy(greatest, ((i - 6) * 29.530588853 - 2) * 1440)
    const at = SearchMoonPhase(body === 'moon' ? 180 : 0, near, 5)!.date
    const { up } = shadowAt(body, at)
    return {
      at,
      up,
      rising: shadowAt(body, shiftBy(at, 60)).up > up,
      eclipse: list.some((item) => Math.abs(item.greatest.getTime() - at.getTime()) < 1440 * MINUTE),
    }
  })
}
