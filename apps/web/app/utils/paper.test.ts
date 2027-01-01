import { describe, expect, it } from 'vitest'
import { PAPERS, contrast, inkFor, isPaperChoice, paperStyle } from './paper'

// specs/yasin-tahlil/spec.md — every paper can be read.
describe('papers', () => {
  it('knows contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast('#777777', '#777777')).toBe(1)
  })
  it('keeps every paper at 7:1 or better, without glare', () => {
    for (const { paper, ink } of Object.values(PAPERS)) {
      expect(contrast(paper, ink)).toBeGreaterThanOrEqual(7)
      expect(contrast(paper, ink)).toBeLessThan(14)
    }
  })
  it('finds an ink for any colour', () => {
    for (let r = 0; r < 256; r += 15)
      for (let g = 0; g < 256; g += 15)
        for (let b = 0; b < 256; b += 15) {
          const paper = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`
          expect(contrast(paper, inkFor(paper)), paper).toBeGreaterThanOrEqual(4.5)
        }
  })
  it('follows Home and takes only what it knows', () => {
    expect(paperStyle('home', '#102030', '#35463d')['--bg']).toBe('#35463d')
    expect(['green', 'own', 'home', 'pink', 3, 'toString'].map(isPaperChoice)).toEqual([true, true, true, false, false, false])
    expect(paperStyle('own', '#102030')).toMatchObject({ '--bg': '#102030', colorScheme: 'dark' })
    expect(paperStyle('own', 'nonsense')['--bg']).toBe(PAPERS.sepia.paper)
  })
})
