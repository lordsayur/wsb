import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOME_SLIDE,
  HOME_SLIDES,
  homeSlideFromPath,
  homeSlideIndex,
  homeSlidePath,
  isHomeSlide,
  resolveHomeSlide,
  settleSide,
  slidePlace,
  slideShare,
  springAt,
  stepHomeSlide,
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
