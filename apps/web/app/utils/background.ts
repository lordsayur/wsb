// specs/web/spec.md — the summary backdrop. Two looks: the 3D wall (default)
// and the CSS aurora that came before it. This module is pure: the choice
// type, the sun/moon maths and the repeat maths, so the scene only draws
// what it is told.

export type BackgroundStyle = 'wall' | 'aurora'

export const BACKGROUNDS: BackgroundStyle[] = ['wall', 'aurora']

/** The wall is the default; the aurora stays one tap away in Settings. */
export const DEFAULT_BACKGROUND: BackgroundStyle = 'wall'

export function isBackgroundStyle(value: unknown): value is BackgroundStyle {
  return value === 'wall' || value === 'aurora'
}

export interface WallLight {
  /** Which body is up. */
  kind: 'sun' | 'moon'
  color: string
  intensity: number
  /** Directional light position, in wall units. */
  position: [number, number, number]
}

/** Shallow field of view: the wall reads flat, like standing in front of it. */
export const WALL_FOV = 35
export const WALL_CAMERA_Z = 7.5
/** The wall overfills the frame a touch, for any rounding at its edge; the
 *  camera never moves, so this no longer has to absorb any drift. */
export const WALL_OVERSCAN = 1.08
/** The text band takes the top 60% of the frame; the tiles keep the rest. */
export const TEXT_SHARE = 0.6

/** The wooden dado rail that bridges the seam, in wall units. */
export const RAIL_HEIGHT = 0.085
/** The rail is a squashed half-cylinder: how far that half bulges forward. */
export const RAIL_DEPTH = 0.028
/** How deep the rail sinks into the wall, so its edges never z-fight. */
export const RAIL_BITE = 0.006
/** World length covered by one tile of the rail's grain texture. */
export const RAIL_GRAIN_LENGTH = 1.2
/**
 * Target world length of one tile of the cement/tile bands' own patterns.
 * Small on purpose: rounding the wall's width to a whole number of tiles this
 * size barely stretches the pattern, where rounding to the one or two tiles
 * a plain height-matched repeat would give visibly squashes or stretches it.
 */
export const BAND_GRAIN_LENGTH = 2

/**
 * How many times the rail's grain texture repeats along the wall, so a long
 * moulding keeps a natural grain scale instead of smearing one strip. Whole
 * tiles only: the tile is seamless along its length, so integer repeats join
 * invisibly.
 */
export function railRepeats(
  railWidth: number,
  grainLength: number = RAIL_GRAIN_LENGTH,
): number {
  return Math.max(1, Math.round(railWidth / Math.max(grainLength, 0.0001)))
}

const SUN_COLOR = '#ffe5b4'
const MOON_COLOR = '#a3c1ff'
const SUN_INTENSITY = 2.4
const MOON_INTENSITY = 0.9

/**
 * The glint's fixed position, in wall units: close enough to the camera's own
 * axis that its specular hotspot lands in view, and angled so that hotspot
 * sits at the tile band's own vertical middle rather than up near the cement
 * seam. (The maths: a directional light's hotspot on a flat, camera-facing
 * plane peaks where the half-vector between the view ray and the light's
 * direction lines up with the surface normal; working that back from the
 * tile's midline gives this position.) No longer swayed by anything — the
 * reader's tilt used to move it, but that needed a permission prompt on iOS,
 * so the light just sits here now.
 */
export const GLINT_BASE: [number, number, number] = [0, -0.6, 3]

/**
 * The hanging lamp, used instead of the moon once the clock turns to night:
 * one warm pool of light from overhead rather than a light that reaches the
 * whole wall evenly. Its falloff — `CEILING_LAMP_DISTANCE` cuts it off,
 * `CEILING_LAMP_DECAY` is the physically-correct inverse-square falloff — is
 * what actually leaves the corners of the frame in the dark.
 */
export const CEILING_LAMP_COLOR = '#ffcd8c'
export const CEILING_LAMP_BASE: [number, number, number] = [0, 1.4, 2]
export const CEILING_LAMP_DISTANCE = 6
export const CEILING_LAMP_DECAY = 2

/**
 * The night light, off: no lamp at all, just the moon's own ambient cast —
 * cool and dim rather than the lamp's warm pool, with the moon's own arc and
 * glint standing in for its reflection on the glaze, the same way the sun's
 * do by day.
 */
export const NIGHT_AMBIENT_COLOR = '#30406e'
export const NIGHT_HEMISPHERE_SKY = '#1b2743'
export const NIGHT_HEMISPHERE_GROUND = '#05070f'
export const NIGHT_FILL_COLOR = '#aebfe8'

/** How fast the wall drifts to the left, in wall units a second. Slow: it
 *  reads as a living backdrop, not a marquee. */
export const WALL_SCROLL_SPEED = 0.03
/** However few copies of the wall it takes to always cover the visible width
 *  plus one spare on each side, there are never fewer than this many. */
export const MIN_WALL_UNITS = 3

export interface PrayerBoundaries {
  /** Each a minute-of-day (0-1439), in the prayer times' own local clock. */
  syuruk: number
  asar: number
  maghrib: number
  subuh: number
}

/**
 * Boundary minutes to light the wall by before today's real prayer times have
 * loaded (or in a story): roughly Brunei's typical rise/set, so there is
 * never a flash of the wrong look while the real times are still loading.
 */
export const DEFAULT_WALL_BOUNDS: PrayerBoundaries = {
  syuruk: 6 * 60,
  asar: 15 * 60 + 30,
  maghrib: 18 * 60 + 15,
  subuh: 5 * 60,
}

const clampUnit01 = (value: number) => Math.min(1, Math.max(0, value))

/** Minutes elapsed from `start` to `at`, wrapping past midnight (0 if equal). */
const elapsedSince = (start: number, at: number) => (at - start + 1440) % 1440

/** Minutes from `start` to `end`, wrapping past midnight; never zero, so
 *  dividing by it is always safe even if the two prayer times coincide. */
const durationBetween = (start: number, end: number) =>
  Math.max((end - start + 1440) % 1440, 1)

/** Whether `at` falls in `[start, end)`, wrapping past midnight. */
const withinWindow = (start: number, end: number, at: number) =>
  elapsedSince(start, at) < durationBetween(start, end)

/** Clock time the lamp's default schedule switches off, minutes since
 *  midnight (10 PM). */
export const DEFAULT_LAMP_OFF_MINUTE = 22 * 60

/**
 * Whether the lamp defaults on at a moment, absent an explicit reader
 * choice: on from maghrib (through isyak) until 10 PM, off from 10 PM until
 * subuh, on again from subuh onward. Only meaningful at night — by day
 * `wallLight`'s own kind already decides the look, not this.
 */
export function defaultNightLightOn(
  minuteOfDay: number,
  bounds: PrayerBoundaries,
): boolean {
  const local = ((minuteOfDay % 1440) + 1440) % 1440
  if (withinWindow(bounds.maghrib, DEFAULT_LAMP_OFF_MINUTE, local)) return true
  if (withinWindow(DEFAULT_LAMP_OFF_MINUTE, bounds.subuh, local)) return false
  return true
}

/**
 * The light for a moment in the day, by the day's own prayer times rather
 * than a fixed clock split. The sun's arc runs syuruk -> asar, then holds at
 * its set position for the rest of the afternoon into dusk; the moon's arc
 * runs maghrib -> subuh, then holds at its set position through the rest of
 * the pre-dawn dark. Together the two cover the full day with no gap: day is
 * [syuruk, maghrib), night is everything else. `minuteOfDay` and every bound
 * are minutes since local midnight (0-1439).
 */
export function wallLight(
  minuteOfDay: number,
  bounds: PrayerBoundaries = DEFAULT_WALL_BOUNDS,
): WallLight {
  const local = ((minuteOfDay % 1440) + 1440) % 1440
  const { syuruk, asar, maghrib, subuh } = bounds
  const day = local >= syuruk && local < maghrib
  // 0 at the body's rise, 1 at its set (then held there until the next arc).
  const progress = day
    ? clampUnit01(elapsedSince(syuruk, local) / durationBetween(syuruk, asar))
    : clampUnit01(elapsedSince(maghrib, local) / durationBetween(maghrib, subuh))
  const angle = Math.PI * progress
  const reach = day ? 2.2 : 1.8
  return {
    kind: day ? 'sun' : 'moon',
    color: day ? SUN_COLOR : MOON_COLOR,
    intensity: day ? SUN_INTENSITY : MOON_INTENSITY,
    position: [
      -Math.cos(angle) * reach,
      Math.sin(angle) * reach + 0.4,
      1.6,
    ],
  }
}

