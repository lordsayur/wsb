import { describe, expect, it } from 'vitest'
import {
  BACKGROUNDS,
  DEFAULT_BACKGROUND,
  isBackgroundStyle,
  mosaicLayout,
  pageColour,
  patternTile,
  readBackground,
  wallLight,
} from './background'
import { contrast, inkFor } from './paper'
import { PALETTES } from './theme'

// specs/web/spec.md — the summary backdrop's choice, tile size and sun/moon cycle.
describe('background choice', () => {
  it('defaults to the star screen and accepts only the six looks', () => {
    expect(DEFAULT_BACKGROUND).toBe('lattice')
    expect(BACKGROUNDS).toHaveLength(6)
    for (const look of BACKGROUNDS) expect(isBackgroundStyle(look)).toBe(true)
    expect(isBackgroundStyle('video')).toBe(false)
    expect(isBackgroundStyle(undefined)).toBe(false)
  })

  it('reads a saved choice, and the old photographed wall as its redrawing', () => {
    expect(readBackground('mosaic')).toBe('mosaic')
    expect(readBackground('wall')).toBe('zellij')
    expect(readBackground('gone')).toBe('lattice')
  })
})

describe('pattern tile', () => {
  it('fills the band and keeps the drawing\'s shape', () => {
    expect(patternTile('tenunan', 270)).toEqual({ width: 260, height: 270 })
    expect(patternTile('tenunan', 324).height).toBe(324)
    expect(patternTile('tenunan', 324).width).toBeCloseTo(312)
  })

  it('crops on a low band instead of shrinking away', () => {
    expect(patternTile('kipas', 117).height).toBe(216)
  })
})

describe('band light', () => {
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

  it('keeps the body above the band all day', () => {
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

describe('mosaic layout', () => {
  it('gives a phone nearly its whole width for the words, with no side bands', () => {
    const wall = mosaicLayout(375, 667)
    expect(wall.panel.right - wall.panel.left).toBe(363)
    expect(wall.sides).toBe(false)
  })

  it('climbs the vine up both sides once there is room beside the panel', () => {
    const wall = mosaicLayout(1440, 900)
    expect(wall.sides).toBe(true)
    expect(wall.panel.left).toBeGreaterThan(wall.frieze)
    expect(wall.panel.left).toBe(1440 - wall.panel.right)
  })

  it('ends the panel where the text share ends', () => {
    expect(mosaicLayout(390, 800).panel.bottom).toBeCloseTo(560)
  })

  it('lowers the arch on a phone lying on its side', () => {
    expect(mosaicLayout(844, 390).panel.spring).toBeLessThan(
      mosaicLayout(390, 844).panel.spring,
    )
  })
})

// specs/web/spec.md — Page colour.
describe('page colour', () => {
  it('can be read on, by the theme and by the long texts, in every look', () => {
    for (const look of BACKGROUNDS)
      for (const { color } of PALETTES) {
        const [dark, light] = [pageColour(look, 'dark', color), pageColour(look, 'light', color)]
        expect(contrast(dark, '#f4f4f1'), `${look} dark`).toBeGreaterThanOrEqual(7)
        expect(contrast(light, '#1c1917'), `${look} light`).toBeGreaterThanOrEqual(7)
        for (const page of [dark, light]) expect(contrast(page, inkFor(page)), look).toBeGreaterThanOrEqual(7)
      }
  })
  it('gives the aurora a breath of the accent', () => {
    expect(pageColour('aurora', 'dark', '#000000')).not.toBe(pageColour('aurora', 'dark', '#ffffff'))
  })
})
