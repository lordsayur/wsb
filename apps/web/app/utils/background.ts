// specs/web/spec.md — the summary backdrop: four pattern bands, the
// mosaic wall and the CSS aurora. This module is pure: the choice, the size of
// each tile, the mosaic's layout and the sun/moon maths, so the scene only draws what it is told.

import type { ThemeMode } from './theme'

/** The pattern designs: a flat drawing, and the same drawing lit in 3D. */
export type PatternStyle = 'tenunan' | 'lattice' | 'kipas' | 'zellij'
export type BackgroundStyle = PatternStyle | 'mosaic' | 'aurora'

export const BACKGROUNDS: BackgroundStyle[] = [
  'lattice',
  'tenunan',
  'kipas',
  'mosaic',
  'zellij',
  'aurora',
]

/** The star screen is the default. */
export const DEFAULT_BACKGROUND: BackgroundStyle = 'lattice'

/** The choice a cookie holds. `wall` was the photographed tile wall that the
 *  zellige is redrawn from, so whoever chose it keeps their pattern. */
export function readBackground(saved: unknown): BackgroundStyle {
  if (saved === 'wall') return 'zellij'
  return isBackgroundStyle(saved) ? saved : DEFAULT_BACKGROUND
}

export function isBackgroundStyle(value: unknown): value is BackgroundStyle {
  return BACKGROUNDS.includes(value as BackgroundStyle)
}

export interface WallLight {
  /** Which body is up. */
  kind: 'sun' | 'moon'
  color: string
  intensity: number
  /** Directional light position, in world units. */
  position: [number, number, number]
}

export const WALL_CAMERA_Z = 7.5
/** One CSS pixel in world units, whatever the screen. */
export const WALL_UNIT = 0.0056

/** The camera's vertical field of view that frames a surface this tall. */
export const wallFov = (height: number) =>
  (Math.atan((height * WALL_UNIT) / 2 / WALL_CAMERA_Z) * 360) / Math.PI

/** The words take the top 70% of the frame, the pattern band the rest. */
export const TEXT_SHARE = 0.7

/** Each drawing's size in CSS pixels, as scripts/patterns/draw.js makes it. */
const TILE_HEIGHT = 270
const TILE_WIDTH: Record<PatternStyle, number> = { lattice: 130, tenunan: 260, kipas: 418, zellij: 336 }

/**
 * The size a design's tile is shown at in a band this tall. It fills the
 * height, but never shrinks under 80%: a low band crops the foot instead. The
 * flat band says the same in CSS: `auto max(100%, 216px)`.
 */
export function patternTile(style: PatternStyle, bandHeight: number) {
  const height = Math.max(bandHeight, TILE_HEIGHT * 0.8)
  return { width: (TILE_WIDTH[style] * height) / TILE_HEIGHT, height }
}

/** Where each part of the mosaic wall sits, in CSS pixels from the top left. */
export interface MosaicLayout {
  /** The marble panel: straight sides up to `spring`, then an arch to `apex`. */
  panel: { left: number; right: number; spring: number; apex: number; bottom: number }
  /** The air muleh band's height, under the panel and beside it. */
  frieze: number
  /** Whether there is room for the band to climb both sides of the panel. */
  sides: boolean
  /** Half the thickness of the gold moulding. */
  moulding: number
  /** One repeat of the star, centre to centre. */
  star: number
}

/**
 * Lay the wall out for a screen. The panel is the reading column plus its own
 * margin, so on a phone it all but fills the width and only the arch's corners
 * and the foot of the wall show tiles; a wide screen shows them either side.
 */
export function mosaicLayout(width: number, height: number): MosaicLayout {
  const wide = width >= 700
  const low = height <= 480
  const frieze = low ? 30 : wide ? 68 : 50
  const span = Math.min(width - 12, 800)
  const left = (width - span) / 2
  return {
    panel: {
      left,
      right: width - left,
      spring: low ? 60 : 104,
      apex: low ? -12 : 8,
      bottom: height * TEXT_SHARE,
    },
    frieze,
    sides: left >= frieze + 40,
    moulding: wide ? 6 : 4,
    star: wide ? 208 : 164,
  }
}

const SUN_COLOR = '#ffe5b4'
const MOON_COLOR = '#a3c1ff'
const SUN_INTENSITY = 2.4
const MOON_INTENSITY = 0.9

export interface PrayerBoundaries {
  /** Each a minute-of-day (0-1439), in the prayer times' own local clock. */
  syuruk: number
  asar: number
  maghrib: number
  subuh: number
}

/**
 * Boundary minutes to light the band by before today's real prayer times have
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


/** Each look's wall, as one flat colour for every other page. Matched to SummaryBackdrop.vue. */
const PAGE_COLOURS: Record<Exclude<BackgroundStyle, 'aurora'>, Record<ThemeMode, string>> = {
  lattice: { dark: '#35463d', light: '#eee8dc' },
  tenunan: { dark: '#2a2b2f', light: '#f6efdd' },
  kipas: { dark: '#12263a', light: '#faf8f4' },
  // The plaster's own colour, a shade calmer: whole pages are read on it.
  zellij: { dark: '#5a3728', light: '#f6d8bc' },
  // The panel that carries the words.
  mosaic: { dark: '#14424f', light: '#f1e8d6' },
}
/** The aurora has no wall: the theme's own page with a breath of its accent. */
const AURORA = { dark: ['#191c1f', 0.14], light: ['#faf8f2', 0.16] } as const

export function pageColour(style: BackgroundStyle, mode: ThemeMode, primary: string): string {
  if (style !== 'aurora') return PAGE_COLOURS[style][mode]
  const [base, share] = AURORA[mode]
  const at = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5]
    .map((i) => Math.round(at(base, i) * (1 - share) + at(primary, i) * share).toString(16).padStart(2, '0'))
    .join('')}`
}
