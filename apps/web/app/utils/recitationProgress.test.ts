import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK, NO_RECITATION, TEXT_SIZES, dayOf, parseLook, parseRecitation } from './recitationProgress'

// specs/yasin-tahlil/spec.md — what the device keeps.
describe('parseRecitation', () => {
  const kept = JSON.stringify({
    day: '2027-01-01',
    place: 'yasin-4:45',
    counts: { 'tahlil-31': 40, bad: -1, worse: 'x' },
  })
  it('keeps everything for the day', () => {
    expect(parseRecitation(kept, '2027-01-01')).toEqual({ place: 'yasin-4:45', counts: { 'tahlil-31': 40 } })
  })
  it('drops only the counts the next day', () => {
    expect(parseRecitation(kept, '2027-01-02')).toEqual({ place: 'yasin-4:45', counts: {} })
  })
  it('starts over when nothing or nonsense is stored', () => {
    for (const raw of [null, '{oops', '[]', '7', '{"place":7,"counts":3}'])
      expect(parseRecitation(raw, '2027-01-01')).toEqual(NO_RECITATION)
  })
  it('writes a day with leading zeros', () => {
    expect(dayOf(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01')
  })
})

describe('parseLook', () => {
  it('keeps the size, the paper and the own colour', () => {
    const look = { size: 3, paper: 'own', own: '#102030' }
    expect(parseLook(look)).toEqual(look)
  })
  it('mends nonsense', () => {
    for (const value of [null, undefined, 7, 'x', [], { size: 'x', paper: 'pink', own: 'red' }])
      expect(parseLook(value)).toEqual(DEFAULT_LOOK)
    expect(parseLook({ size: 99 }).size).toBe(TEXT_SIZES.length - 1)
  })
})
