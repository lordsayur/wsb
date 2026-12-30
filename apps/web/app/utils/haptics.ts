// specs/web/spec.md — haptics: a short buzz where the device supports it.
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return
  navigator.vibrate(pattern)
}

/**
 * An iPhone has no web vibration, but ticks when a finger flips a native switch.
 * ponytail: undocumented and one tick for each tap; drop it once Safari can vibrate.
 */
export function ticksBySwitch(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !navigator.vibrate &&
    navigator.maxTouchPoints > 0 &&
    'switch' in HTMLInputElement.prototype
  )
}

/** Under about 20 ms many phones do nothing that can be felt. */
export const INCREMENT_VIBRATION = 25
export const DECREMENT_VIBRATION = 25
export const RESET_VIBRATION = [20, 40, 20]
export const MILESTONE_VIBRATION = [40, 70, 40, 70, 40]
