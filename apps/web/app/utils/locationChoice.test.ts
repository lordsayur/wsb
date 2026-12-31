import { describe, expect, it } from 'vitest'
import { looksByItself, readLocationChoice } from './locationChoice'

// specs/mosques/spec.md — position: remembered, stopped, refused.
describe('location choice', () => {
  it('reads only what it wrote', () => {
    expect(['on', 'off', '', '4.9,114.9', null].map(readLocationChoice)).toEqual([
      'on',
      'off',
      null,
      null,
      null,
    ])
  })
  it('looks by itself once used, also where the browser does not tell', () => {
    expect(looksByItself('on', null)).toBe(true)
    expect(looksByItself('on', 'prompt')).toBe(true)
    expect(looksByItself(null, 'granted')).toBe(true)
  })
  it('does not look before the first tap, after stopping, or when refused', () => {
    expect(looksByItself(null, null)).toBe(false)
    expect(looksByItself(null, 'prompt')).toBe(false)
    expect(looksByItself('off', 'granted')).toBe(false)
    expect(looksByItself('on', 'denied')).toBe(false)
  })
})
