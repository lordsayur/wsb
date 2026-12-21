// specs/web/spec.md — install: iOS has no `beforeinstallprompt`, so it gets
// add-to-home-screen steps where another browser gets a native action.
export function isIosDevice(userAgent: string): boolean {
  return /iPad|iPhone|iPod/.test(userAgent)
}

/**
 * Whether the page runs as an installed app: the standard `display-mode`, or
 * iOS Safari's own `navigator.standalone` (older iOS has no media query for
 * it). Read directly because an iOS home-screen app has its own storage and
 * never saw the browser's dismissal.
 */
export function isStandaloneDisplay(
  matches: (query: string) => boolean,
  navigatorStandalone?: boolean,
): boolean {
  return (
    navigatorStandalone === true ||
    matches('(display-mode: standalone)') ||
    matches('(display-mode: fullscreen)') ||
    matches('(display-mode: minimal-ui)')
  )
}
