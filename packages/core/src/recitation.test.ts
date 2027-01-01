import { describe, expect, it } from 'vitest'
import { paragraphs, repeatDone, stepRepeat } from './recitation.ts'

// specs/yasin-tahlil/spec.md — counting a repetition.
describe('stepRepeat', () => {
  it('counts to the target and no further', () => {
    let count = 0
    for (let tap = 0; tap < 40; tap += 1) count = stepRepeat(33, count, 1)
    expect(count).toBe(33)
    expect(repeatDone(33, count)).toBe(true)
  })
  it('undoes one, but not below zero', () => {
    expect(stepRepeat(3, 3, -1)).toBe(2)
    expect(repeatDone(3, 2)).toBe(false)
    expect(stepRepeat(3, 0, -1)).toBe(0)
  })
  it('mends a count that makes no sense', () => {
    expect(stepRepeat(3, Number.NaN, 1)).toBe(0)
    expect(stepRepeat(3, 900, -1)).toBe(3)
  })
})

describe('paragraphs', () => {
  it('keeps joined blocks together, also when the first has nothing to join', () => {
    const groups = paragraphs([
      { id: 'a', joined: true },
      { id: 'b', joined: true },
      { id: 'c' },
      { id: 'd', joined: true },
      { id: 'e' },
    ])
    expect(groups.map((group) => group.map(({ id }) => id).join(''))).toEqual(['ab', 'cd', 'e'])
  })
})
