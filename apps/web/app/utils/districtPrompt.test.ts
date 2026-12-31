import { describe, expect, it } from 'vitest'
import { decline, districtToOffer, readDeclined } from './districtPrompt'

// specs/web/spec.md — the district prompt.
describe('district prompt', () => {
  it('offers the district the reader is in when another is chosen', () => {
    expect(districtToOffer('tutong', 'bruneiMuara', null)).toBe('tutong')
    expect(districtToOffer('tutong', 'tutong', null)).toBeNull()
    expect(districtToOffer(null, 'tutong', null)).toBeNull()
  })
  it('remembers every "Not now", for that district only', () => {
    const once = decline('tutong', 'bruneiMuara', null)
    expect(districtToOffer('tutong', 'bruneiMuara', once)).toBeNull()
    expect(districtToOffer('belait', 'bruneiMuara', once)).toBe('belait')
    const twice = decline('belait', 'bruneiMuara', once)
    expect(districtToOffer('tutong', 'bruneiMuara', twice)).toBeNull()
    expect(districtToOffer('belait', 'bruneiMuara', twice)).toBeNull()
  })
  it('asks afresh once another district is chosen', () => {
    const declined = decline('tutong', 'bruneiMuara', null)
    expect(districtToOffer('tutong', 'belait', declined)).toBe('tutong')
    expect(decline('tutong', 'belait', decline('bruneiMuara', 'tutong', null)).places).toEqual(['tutong'])
  })
  it('ignores what it cannot read', () => {
    const kept = decline('tutong', 'bruneiMuara', null)
    expect(readDeclined(JSON.stringify(kept))).toEqual(kept)
    for (const bad of [null, '', 'null', '[]', '{"chosen":"x","places":[]}', '{"chosen":"tutong"}']) {
      expect(readDeclined(bad)).toBeNull()
    }
  })
})
