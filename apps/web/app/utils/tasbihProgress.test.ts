import { describe, expect, it } from 'vitest'
import { NO_PROGRESS, parseProgress } from './tasbihProgress'

// specs/tasbih/spec.md — counts stay on the device.
describe('parseProgress', () => {
  it('takes over the count of an earlier version', () => {
    expect(parseProgress('33', '50', null)).toEqual({ count: 33, step: 50, chosen: '', totals: {} })
  })
  it('starts at the free count, also when damaged', () => {
    expect(parseProgress(null, null, null)).toEqual(NO_PROGRESS)
    expect(parseProgress('x', 'x', '{oops')).toEqual(NO_PROGRESS)
  })
  it('keeps each zikir where it was', () => {
    const kept = JSON.stringify({ chosen: 'fatimah', totals: { fatimah: 40, za: -1, zb: 'x' } })
    expect(parseProgress(null, null, kept)).toMatchObject({ chosen: 'fatimah', totals: { fatimah: 40 } })
  })
})
