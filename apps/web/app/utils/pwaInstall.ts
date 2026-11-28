// specs/web/spec.md — install: iOS has no `beforeinstallprompt`, so it gets
// add-to-home-screen steps where another browser gets a native action.
export function isIosDevice(userAgent: string): boolean {
  return /iPad|iPhone|iPod/.test(userAgent)
}
