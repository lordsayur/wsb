import { MOSQUE_DISTRICTS } from '@wsb/core'
import { describe, expect, it } from 'vitest'
import { PIN_ZOOM, pinProblem, pinStart, toPin } from './pin'

// specs/mosques/spec.md — pinning a mosque.
const pin = { lat: 4.88942, lng: 114.9392 }
const reader = { lat: 4.6, lng: 114.2 }

describe('pin', () => {
  it('opens at the pin, then the reader, then the district', () => {
    expect(pinStart(pin, reader, 'tutong').at).toEqual(pin)
    expect(pinStart(null, reader, 'tutong').at).toEqual(reader)
    const district = pinStart(null, null, 'tutong')
    expect(pinStart(null, { lat: 3.14, lng: 101.69 }, 'tutong')).toEqual(district)
    for (const id of MOSQUE_DISTRICTS) expect(pinProblem(pinStart(null, null, id))).toBe('closer')
  })
  it('takes only a spot in Brunei, seen from close by', () => {
    expect(pinProblem({ at: pin, zoom: PIN_ZOOM })).toBeNull()
    expect(pinProblem({ at: pin, zoom: PIN_ZOOM - 0.1 })).toBe('closer')
    expect(pinProblem({ at: { lat: 4.88, lng: 113.9 }, zoom: 18 })).toBe('outside')
    expect(pinProblem(pinStart(pin, null, 'tutong'))).toBeNull()
  })
  it('keeps it to about a metre', () => {
    expect(toPin({ lat: 4.889421234, lng: 114.939204999 })).toEqual({ lat: 4.88942, lng: 114.9392 })
  })
})
