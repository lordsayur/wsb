// specs/web/spec.md — the summary backdrop. Two looks: the 3D wall (default)
// and the CSS aurora that came before it. This module is pure: the choice type
// and the sun/moon maths, so the scene only draws what it is told.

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

/** How far the phone is tilted before the wall reaches its full drift, degrees. */
export const TILT_RANGE = 30

/** How far the lamp swings, in wall units, at the edge of the drift. */
export const LIGHT_SWAY = 1.1

/**
 * The glint's rest position, in wall units: close enough to the camera's own
 * axis that its specular hotspot lands in view, and angled so that hotspot
 * sits at the tile band's own vertical middle rather than up near the cement
 * seam. (The maths: a directional light's hotspot on a flat, camera-facing
 * plane peaks where the half-vector between the view ray and the light's
 * direction lines up with the surface normal; working that back from the
 * tile's midline gives this position.)
 */
export const GLINT_BASE: [number, number, number] = [0, -0.6, 3]
/** How far the glint sways at the edge of the drift — the whole point of it
 *  is to slide across the tiles as the reader tilts. */
export const GLINT_SWAY = 0.9

/**
 * The hanging lamp, used instead of the moon once the clock turns to night:
 * one warm pool of light from overhead rather than a light that reaches the
 * whole wall evenly. It swings by the same tilt the sun's lamp does (it takes
 * the same rig slot), but its falloff — `CEILING_LAMP_DISTANCE` cuts it off,
 * `CEILING_LAMP_DECAY` is the physically-correct inverse-square falloff — is
 * what actually leaves the corners of the frame in the dark.
 */
export const CEILING_LAMP_COLOR = '#ffcd8c'
export const CEILING_LAMP_BASE: [number, number, number] = [0, 1.4, 2]
export const CEILING_LAMP_DISTANCE = 6
export const CEILING_LAMP_DECAY = 2

const clampUnit = (value: number) => Math.min(1, Math.max(-1, value))
/** Negation turns 0 into -0, which is not the same number to a strict compare. */
const negate = (value: number) => (value === 0 ? 0 : -value)

/**
 * The wall drift for a device-orientation reading, as a share of the way to
 * full drift on each axis (-1..1). Measured against the pose the phone was held
 * in when it calibrated, so it works however the reader holds it, and the axes
 * swap when the screen is turned on its side.
 */
export function tiltDrift(
  beta: number,
  gamma: number,
  baselineBeta: number,
  baselineGamma: number,
  landscape = false,
  range: number = TILT_RANGE,
): { x: number; y: number } {
  const span = Math.max(range, 0.0001)
  const across = clampUnit((gamma - baselineGamma) / span)
  const along = clampUnit((beta - baselineBeta) / span)
  return landscape ? { x: along, y: negate(across) } : { x: across, y: along }
}

/**
 * Where the lamp sits for a drift: it travels with the view, so the light rakes
 * across the normals and the specular highlights slide as the reader moves.
 */
export function lightSway(
  x: number,
  y: number,
  sway: number = LIGHT_SWAY,
): [number, number, number] {
  return [clampUnit(x) * sway, clampUnit(y) * sway * 0.6, 0]
}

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

/**
 * UV repeat that makes a texture cover a plane of the given aspect without
 * stretching it: the wider side wins and the other is cropped, then centred.
 */
export function coverRepeat(
  planeAspect: number,
  textureAspect: number,
): { repeat: [number, number]; offset: [number, number] } {
  const plane = Math.max(planeAspect, 0.0001)
  const texture = Math.max(textureAspect, 0.0001)
  // The narrower axis keeps the whole texture; the wider one is cropped so the
  // visible texture share matches the plane, centred.
  const repeatX = plane < texture ? plane / texture : 1
  const repeatY = plane < texture ? 1 : texture / plane
  return {
    repeat: [repeatX, repeatY],
    offset: [(1 - repeatX) / 2, (1 - repeatY) / 2],
  }
}
