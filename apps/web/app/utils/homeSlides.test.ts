import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOME_SLIDE,
  HOME_SLIDES,
  homeSlideFromPath,
  homeSlideIndex,
  homeSlidePath,
  insideSummaryPage,
  isHomeSlide,
  resolveHomeSlide,
  settleSide,
  slidePlace,
  slideShare,
  springAt,
  stepHomeSlide,
  summaryKeyScroll,
  summaryPageAt,
} from './homeSlides'

// specs/web/spec.md — home slides are separate routes in a looping order.
describe('homeSlides', () => {
  it('orders the slides summary, today, week', () => {
    expect(HOME_SLIDES).toEqual(['summary', 'today', 'week'])
  })

  it('accepts only known slides', () => {
    expect(isHomeSlide('today')).toBe(true)
    expect(isHomeSlide('summary')).toBe(true)
    expect(isHomeSlide('week')).toBe(true)
    expect(isHomeSlide('month')).toBe(false)
    expect(isHomeSlide(undefined)).toBe(false)
  })

  it('falls back to the first slide', () => {
    expect(resolveHomeSlide('nonsense')).toBe(DEFAULT_HOME_SLIDE)
    expect(resolveHomeSlide(null)).toBe(DEFAULT_HOME_SLIDE)
    expect(resolveHomeSlide('week')).toBe('week')
  })

  it('maps a slide to its route and back', () => {
    expect(homeSlidePath('week')).toBe('/week')
    expect(homeSlidePath('summary')).toBe('/')
    expect(homeSlideFromPath('/')).toBe('summary')
    expect(homeSlideFromPath('/today')).toBe('today')
    expect(homeSlideFromPath('/week')).toBe('week')
    expect(homeSlideFromPath('/prayer-times')).toBe('summary')
  })

  it('maps a slide to its index', () => {
    expect(homeSlideIndex('summary')).toBe(0)
    expect(homeSlideIndex('today')).toBe(1)
    expect(homeSlideIndex('week')).toBe(2)
    expect(homeSlideIndex('bad')).toBe(0)
  })

  it('wraps when stepping past either end', () => {
    expect(stepHomeSlide('summary', -1)).toBe('week')
    expect(stepHomeSlide('week', 1)).toBe('summary')
    expect(stepHomeSlide('today', 1)).toBe('week')
    expect(stepHomeSlide('today', -1)).toBe('summary')
  })

  it('always has a neighbour on each side', () => {
    expect(slidePlace('today', 'today')).toBe(0)
    expect(slidePlace('week', 'today')).toBe(1)
    expect(slidePlace('summary', 'today')).toBe(-1)
    // Past either end the deck wraps.
    expect(slidePlace('summary', 'week')).toBe(1)
    expect(slidePlace('week', 'summary')).toBe(-1)
  })

  it('shares the screen between two slides while dragging', () => {
    expect(slideShare(0, 0)).toBe(1)
    expect(slideShare(0, -0.25)).toBe(0.75)
    expect(slideShare(1, -0.25)).toBe(0.25)
    expect(slideShare(-1, -0.25)).toBe(0)
  })

  it('springs back from a short slow drag and turns on a long one', () => {
    expect(settleSide(-80, -80, -0.05, 390)).toBe(0)
    expect(settleSide(-200, -200, -0.05, 390)).toBe(-1)
    expect(settleSide(200, 200, 0, 390)).toBe(1)
  })

  it('turns on a flick, but not one back against the drag', () => {
    expect(settleSide(-40, -40, -0.8, 390)).toBe(-1)
    expect(settleSide(-120, -120, 0.8, 390)).toBe(0)
    // A second flick that catches a slide still settling counts by itself.
    expect(settleSide(60, -40, -0.8, 390)).toBe(-1)
  })

  it('springs from the release point to rest without overshooting', () => {
    expect(springAt(-100, -390, 0, 0)).toBe(-100)
    expect(springAt(-100, -390, 0, 600)).toBeCloseTo(-390, 0)
    for (let t = 0; t < 600; t += 16) {
      expect(springAt(-100, -390, 0, t)).toBeGreaterThanOrEqual(-390)
      expect(springAt(-100, -390, -9, t)).toBeGreaterThanOrEqual(-390)
    }
  })
})

describe("the summary's looping pages", () => {
  // Page two is 1,000 tall here: it starts at 700 and its foot shows at 1,000.
  const at = (top: number, end = 1_700) => ({ top, height: 700, starts: [0, 700, end] })

  it('knows which page has the screen, the double of page one included', () => {
    expect([0, 340, 360, 1_000, 1_340, 1_360, 1_700].map((top) => summaryPageAt(at(top))))
      .toEqual([0, 0, 1, 1, 1, 0, 0])
  })

  it('turns between the two pages', () => {
    expect(summaryKeyScroll('ArrowDown', at(0))).toBe(700)
    expect(summaryKeyScroll('PageDown', at(0))).toBe(700)
    expect(summaryKeyScroll('ArrowUp', at(700))).toBe(0)
    expect(summaryKeyScroll('PageUp', at(700))).toBe(0)
  })

  it('scrolls a long page two within its own ends', () => {
    expect(summaryKeyScroll('ArrowDown', at(700))).toBe(780)
    expect(summaryKeyScroll('PageDown', at(700))).toBe(1_000)
    expect(summaryKeyScroll('PageUp', at(900))).toBe(700)
  })

  it('loops at both ends', () => {
    expect(summaryKeyScroll('ArrowDown', at(1_000))).toBe(1_700)
    expect(summaryKeyScroll('ArrowDown', at(700, 1_400))).toBe(1_400)
    expect(summaryKeyScroll('ArrowUp', at(0))).toBe(700)
  })

  it('takes a third page between them, one step at a time', () => {
    // Page two is one screen (700), page three 1,000 tall (1,400), double at 2,400.
    const three = (top: number) => ({ top, height: 700, starts: [0, 700, 1_400, 2_400] })
    expect([0, 700, 1_400, 1_700, 2_400].map((top) => summaryPageAt(three(top))))
      .toEqual([0, 1, 2, 2, 0])
    expect([0, 700, 1_700].map((top) => summaryKeyScroll('PageDown', three(top))))
      .toEqual([700, 1_400, 2_400])
    expect([0, 700, 1_400].map((top) => summaryKeyScroll('PageUp', three(top))))
      .toEqual([1_400, 0, 700])
  })

  it('leaves the wheel to the browser only inside a long page', () => {
    expect([0, 700, 850, 1_000].map((top) => insideSummaryPage(at(top), true)))
      .toEqual([false, true, true, false])
    expect([0, 700, 850, 1_000].map((top) => insideSummaryPage(at(top), false)))
      .toEqual([false, false, true, true])
  })

  it('leaves other keys alone', () => {
    expect(summaryKeyScroll('ArrowLeft', at(0))).toBeNull()
  })
})
