import { describe, expect, it } from 'vitest'
import { addRepeat, moveRepeats, paragraphs, repeatDone, stepRepeat } from './recitation.ts'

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

// specs/recitations/spec.md — repeating some of the words.
describe('repeated words', () => {
  const at = (from: number, to: number, repeat = 3) => ({ from, to, repeat })
  it('stay in order, and a new one takes the place of what it overlaps', () => {
    expect(addRepeat([at(5, 6)], at(1, 2))).toEqual([at(1, 2), at(5, 6)])
    expect(addRepeat([at(1, 2), at(4, 6)], at(2, 4, 7))).toEqual([at(2, 4, 7)])
  })
  it('stay on their words while the text around them changes', () => {
    const move = (before: string, after: string, ...all: ReturnType<typeof at>[]) =>
      moveRepeats(all, before.split(' '), after.split(' '))
    // c d is what repeats.
    expect(move('a b c d e', 'a b c d e f', at(3, 4))).toEqual([at(3, 4)])
    expect(move('a b c d e', 'x a b c d e', at(3, 4))).toEqual([at(4, 5)])
    expect(move('a b c d e', 'b c d e', at(3, 4))).toEqual([at(2, 3)])
    expect(move('a b c d e', 'a b c x d e', at(3, 4))).toEqual([at(3, 5)])
    expect(move('a b c d e', 'a b cc d e', at(3, 4))).toEqual([at(3, 4)])
    expect(move('a b c d e', 'a b c e', at(3, 4))).toEqual([at(3, 3)])
    expect(move('a b c d e', 'a b e', at(3, 4))).toEqual([])
    expect(move('a b c d e', 'a b x e', at(4, 4))).toEqual([at(3, 3)])
    expect(move('a b c d e', 'z', at(1, 1), at(3, 4))).toEqual([at(1, 1)])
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
