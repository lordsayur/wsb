import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BACKGROUND,
  defaultNightLightOn,
  isBackgroundStyle,
  railRepeats,
  wallLight,
} from './background'

// specs/web/spec.md — the summary backdrop's sun/moon cycle and texture cover.
describe('background choice', () => {
  it('defaults to the wall and accepts only the two looks', () => {
    expect(DEFAULT_BACKGROUND).toBe('wall')
    expect(isBackgroundStyle('wall')).toBe(true)
    expect(isBackgroundStyle('aurora')).toBe(true)
    expect(isBackgroundStyle('video')).toBe(false)
    expect(isBackgroundStyle(undefined)).toBe(false)
  })
})

describe('wall light', () => {
  // A representative day: syuruk 6:00, asar 15:30, maghrib 18:15, subuh 5:00.
  const bounds = {
    syuruk: 6 * 60,
    asar: 15 * 60 + 30,
    maghrib: 18 * 60 + 15,
    subuh: 5 * 60,
  }

  it('is the sun from syuruk to maghrib, the moon the rest of the day', () => {
    expect(wallLight(bounds.syuruk, bounds).kind).toBe('sun')
    expect(wallLight(bounds.asar, bounds).kind).toBe('sun')
    expect(wallLight(bounds.maghrib - 1, bounds).kind).toBe('sun')
    expect(wallLight(bounds.maghrib, bounds).kind).toBe('moon')
    expect(wallLight(bounds.subuh, bounds).kind).toBe('moon')
    expect(wallLight(bounds.syuruk - 1, bounds).kind).toBe('moon')
  })

  it('holds the sun at its set position from asar through dusk', () => {
    const atAsar = wallLight(bounds.asar, bounds)
    const midDusk = wallLight(bounds.asar + 30, bounds)
    expect(midDusk.position).toEqual(atAsar.position)
  })

  it('holds the moon at its set position from subuh through dawn', () => {
    const atSubuh = wallLight(bounds.subuh, bounds)
    const preDawn = wallLight(bounds.subuh + 30, bounds)
    expect(preDawn.position).toEqual(atSubuh.position)
  })

  it('puts the sun overhead at the midpoint between syuruk and asar', () => {
    const mid = wallLight((bounds.syuruk + bounds.asar) / 2, bounds)
    expect(mid.position[0]).toBeCloseTo(0)
    expect(mid.position[1]).toBeCloseTo(2.6)
  })

  it('moves the sun from one side to the other between syuruk and asar', () => {
    expect(wallLight(bounds.syuruk + 1, bounds).position[0]).toBeLessThan(0)
    expect(wallLight(bounds.asar - 1, bounds).position[0]).toBeGreaterThan(0)
  })

  it('keeps the body above the wall all day', () => {
    for (let minute = 0; minute < 1440; minute += 30) {
      expect(wallLight(minute, bounds).position[1]).toBeGreaterThan(0)
    }
  })

  it('warms the day and cools the night', () => {
    expect(wallLight(bounds.asar, bounds).color).toBe('#ffe5b4')
    expect(wallLight(bounds.subuh, bounds).color).toBe('#a3c1ff')
    expect(wallLight(bounds.asar, bounds).intensity).toBeGreaterThan(
      wallLight(bounds.subuh, bounds).intensity,
    )
  })

  it('falls back to a sensible default when no boundaries are given', () => {
    expect(wallLight(12 * 60).kind).toBe('sun')
    expect(wallLight(0).kind).toBe('moon')
  })
})

describe('default night light', () => {
  // syuruk 6:00, asar 15:30, maghrib 18:15, subuh 5:00.
  const bounds = {
    syuruk: 6 * 60,
    asar: 15 * 60 + 30,
    maghrib: 18 * 60 + 15,
    subuh: 5 * 60,
  }

  it('is on from maghrib (through isyak) until 10pm', () => {
    expect(defaultNightLightOn(bounds.maghrib, bounds)).toBe(true)
    expect(defaultNightLightOn(20 * 60, bounds)).toBe(true) // isyak-ish
    expect(defaultNightLightOn(22 * 60 - 1, bounds)).toBe(true)
  })

  it('is off from 10pm until subuh', () => {
    expect(defaultNightLightOn(22 * 60, bounds)).toBe(false)
    expect(defaultNightLightOn(0, bounds)).toBe(false)
    expect(defaultNightLightOn(bounds.subuh - 1, bounds)).toBe(false)
  })

  it('is back on from subuh', () => {
    expect(defaultNightLightOn(bounds.subuh, bounds)).toBe(true)
    expect(defaultNightLightOn(bounds.subuh + 30, bounds)).toBe(true)
  })
})

describe('rail repeats', () => {
  it('repeats a grain strip along a long board, one tile per grain length', () => {
    expect(railRepeats(12, 1.2)).toBe(10)
  })

  it('never asks for a fraction of a repeat', () => {
    expect(railRepeats(0.4, 1.2)).toBe(1)
    expect(railRepeats(4.7, 1.2)).toBe(4)
  })
})

