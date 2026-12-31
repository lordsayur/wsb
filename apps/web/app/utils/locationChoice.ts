// specs/mosques/spec.md — whether the app may look up the reader's position by itself.
export type LocationChoice = 'on' | 'off' | null

export function readLocationChoice(value: string | null): LocationChoice {
  return value === 'on' || value === 'off' ? value : null
}

/** `permission` is null where the browser does not tell. */
export function looksByItself(choice: LocationChoice, permission: PermissionState | null): boolean {
  if (choice === 'off' || permission === 'denied') return false
  return choice === 'on' || permission === 'granted'
}
