import { describe, expect, it } from 'vitest'
import { isIosDevice, isStandaloneDisplay } from './pwaInstall'

// specs/web/spec.md — only iOS gets the manual add-to-home-screen steps.
describe('isIosDevice', () => {
  it.each([
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 Version/16.6 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 Version/15.7 Mobile/15E148 Safari/604.1',
  ])('recognises %s', (userAgent) => {
    expect(isIosDevice(userAgent)).toBe(true)
  })

  it.each([
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  ])('does not treat %s as iOS', (userAgent) => {
    expect(isIosDevice(userAgent)).toBe(false)
  })
})

// specs/web/spec.md — the prompt never shows once the app runs installed.
describe('isStandaloneDisplay', () => {
  const only = (mode: string) => (query: string) => query === `(display-mode: ${mode})`
  it('is true for the installed display modes', () => {
    expect(isStandaloneDisplay(only('standalone'))).toBe(true)
    expect(isStandaloneDisplay(only('fullscreen'))).toBe(true)
    expect(isStandaloneDisplay(only('minimal-ui'))).toBe(true)
  })
  it('is true for iOS home-screen apps, which only set navigator.standalone', () => {
    expect(isStandaloneDisplay(() => false, true)).toBe(true)
  })
  it('is false in a browser tab', () => {
    expect(isStandaloneDisplay(only('browser'))).toBe(false)
    expect(isStandaloneDisplay(() => false, false)).toBe(false)
    expect(isStandaloneDisplay(() => false)).toBe(false)
  })
})
