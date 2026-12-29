// specs/web/spec.md — the home carousel's pages. Each slide is its own route so
// analytics counts it apart; the order is the swipe order, and it loops.
export const HOME_SLIDES = ['summary', 'today', 'week'] as const

export type HomeSlide = (typeof HOME_SLIDES)[number]

export const DEFAULT_HOME_SLIDE: HomeSlide = 'summary'

const HOME_SLIDE_PATHS: Readonly<Record<HomeSlide, string>> = {
  summary: '/',  // the base URL, so Add to Home Screen saves `/`
  today: '/today',
  week: '/week',
}

export function isHomeSlide(value: unknown): value is HomeSlide {
  return (
    typeof value === 'string' && (HOME_SLIDES as readonly string[]).includes(value)
  )
}

export function resolveHomeSlide(value: unknown): HomeSlide {
  return isHomeSlide(value) ? value : DEFAULT_HOME_SLIDE
}

export function homeSlidePath(slide: HomeSlide): string {
  return HOME_SLIDE_PATHS[slide]
}

/**
 * The slide a route path shows. Anything else (a stray path)
 * falls back to the first slide, the summary (whose path is `/`).
 */
export function homeSlideFromPath(path: string): HomeSlide {
  const found = HOME_SLIDES.find((slide) => HOME_SLIDE_PATHS[slide] === path)
  return found ?? DEFAULT_HOME_SLIDE
}

/** Index of a slide in the swipe order; a bad value falls back to the default. */
export function homeSlideIndex(value: unknown): number {
  return HOME_SLIDES.indexOf(resolveHomeSlide(value))
}

/** Moves through the slides, wrapping at both ends. */
export function stepHomeSlide(value: unknown, delta: number): HomeSlide {
  const length = HOME_SLIDES.length
  const from = homeSlideIndex(value)
  return HOME_SLIDES[(((from + delta) % length) + length) % length]!
}

/**
 * Where a slide sits beside the current one: -1 before, 0 on screen, 1 after.
 * With three slides both neighbours are always there, so wrapping is just the
 * same move again.
 */
export function slidePlace(id: unknown, current: unknown): -1 | 0 | 1 {
  const length = HOME_SLIDES.length
  const gap = (homeSlideIndex(id) - homeSlideIndex(current) + length) % length
  return gap === 0 ? 0 : gap === 1 ? 1 : -1
}

/**
 * How much of a slide shows, 0..1, when the track has moved `shift` slide widths
 * (negative towards the next slide). Drives the backdrop, the dots and the chrome.
 */
export function slideShare(place: number, shift: number): number {
  return Math.max(0, 1 - Math.abs(place + shift))
}

/** A flick faster than this (px per ms) turns the slide however short it was. */
export const FLICK_SPEED = 0.35
/** Otherwise the slide must have come this share of the way across. */
export const TURN_SHARE = 0.35

/**
 * What a released drag does: -1 or 1 to turn towards that side, 0 to spring back.
 * `dragged` is this gesture's own travel, `offset` where the track is now. They
 * differ when a swipe catches a slide that is still settling.
 */
export function settleSide(
  offset: number,
  dragged: number,
  speed: number,
  width: number,
): -1 | 0 | 1 {
  if (Math.abs(speed) >= FLICK_SPEED) {
    // Flicking back against the drag is a change of mind, not a turn.
    if (Math.sign(speed) !== Math.sign(dragged)) return 0
    return speed < 0 ? -1 : 1
  }
  if (Math.abs(offset) < width * TURN_SHARE) return 0
  return offset < 0 ? -1 : 1
}

/** Spring stiffness, per ms: under half a second to rest, with no bounce. */
const SPRING = 0.018

/** A critically damped spring from `from` to `to`, `t` ms after release. */
export function springAt(from: number, to: number, speed: number, t: number): number {
  const gap = from - to
  // Any faster than this and the slide would shoot past its place.
  const limit = SPRING * Math.abs(gap)
  const pace = Math.max(-limit, Math.min(limit, speed))
  return to + (gap + (pace + SPRING * gap) * t) * Math.exp(-SPRING * t)
}

/** How far an arrow key scrolls a long page, in px. */
const ARROW_SCROLL = 80

/**
 * The summary's scroller. Its pages lie in a row: page one, the others (one
 * screen or longer each), then page one's double, which makes the loop.
 */
export interface SummaryScroll {
  top: number
  /** One screen. */
  height: number
  /** Where each page begins, the double's own start last. */
  starts: readonly number[]
}

/** The page with most of the screen, counted from 0; the double is page one. */
export function summaryPageAt({ top, height, starts }: SummaryScroll): number {
  const index = starts.findLastIndex((start) => start < top + height / 2)
  return index === starts.length - 1 ? 0 : Math.max(0, index)
}

/** Whether the browser may scroll on that way inside a page taller than the screen. */
export function insideSummaryPage(scroll: SummaryScroll, down: boolean): boolean {
  const { top, height, starts } = scroll
  const page = summaryPageAt(scroll)
  if (page === 0) return false
  const first = starts[page]!
  const last = starts[page + 1]! - height
  return down ? top >= first - 1 && top < last - 1 : top > first + 1 && top <= last + 1
}

/**
 * Where a key takes the summary's pages: a scroll offset, or null for any other
 * key. A step up from page one gives the last page's offset, reached from the
 * double.
 */
export function summaryKeyScroll(key: string, scroll: SummaryScroll): number | null {
  const down = key === 'ArrowDown' || key === 'PageDown'
  if (!down && key !== 'ArrowUp' && key !== 'PageUp') return null
  const { top, height, starts } = scroll
  const page = summaryPageAt(scroll)
  if (page === 0) return (down ? starts[1] : starts.at(-2)) ?? 0
  const first = starts[page]!
  const last = starts[page + 1]! - height
  if (down && top >= last - 1) return starts[page + 1]!
  if (!down && top <= first + 1) return first - height
  // Half a page, so the lines behind the pattern band are never skipped.
  const step = key.startsWith('Page') ? height / 2 : ARROW_SCROLL
  return Math.min(last, Math.max(first, down ? top + step : top - step))
}
