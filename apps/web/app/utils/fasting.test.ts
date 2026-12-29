import { describe, expect, it } from 'vitest'
import { leadingBlanks, ramadanYearText } from './fasting'

// specs/fasting/spec.md — display helpers.
describe('fasting display', () => {
  it('writes a year in both calendars, in the locale digits', () => {
    expect(ramadanYearText(1448, [2027, 2027], 'en')).toBe('1448 (2027)')
    expect(ramadanYearText(1419, [1998, 1999], 'ms')).toBe('1419 (1998/1999)')
    expect(ramadanYearText(1448, [2027, 2027], 'ar')).toBe('١٤٤٨ (٢٠٢٧)')
  })

  it('starts the week on Monday', () => {
    expect(['2027-02-08', '2027-02-14'].map(leadingBlanks)).toEqual([0, 6])
  })
})
