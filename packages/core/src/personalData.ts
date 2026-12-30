// specs/personal-data/spec.md — what a reader records in the mini apps, as
// entries that can be merged. Pure rules: the time is passed in.

export interface Entry {
  /** The value; null once deleted. */
  v: unknown
  /** When it last changed, in ms. */
  at: number
}
export type Entries = Record<string, Entry>

/** How one mini app's data becomes entries and back. */
export interface PersonalData<T> {
  id: string
  toValues(data: T): Record<string, unknown>
  /** Drops what does not read as valid. */
  fromValues(values: Record<string, unknown>): T
}

/** The time of data saved before entries existed: older than any real change. */
export const UNKNOWN_TIME = 1
const LATEST_TIME = 1e14
const MAX_ENTRIES = 20_000
const MAX_KEY = 100

const text = (value: unknown) => JSON.stringify(value) ?? 'null'
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Reads stored entries; whatever does not read as valid is dropped. */
export function parseEntries(value: unknown): Entries {
  if (!isObject(value)) return {}
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, MAX_ENTRIES)
      .flatMap(([key, entry]): [string, Entry][] => {
        if (key.length > MAX_KEY || !isObject(entry)) return []
        const { v, at } = entry
        if (!Number.isInteger(at) || (at as number) < 1 || (at as number) > LATEST_TIME) return []
        return [[key, { v: v ?? null, at: at as number }]]
      }),
  )
}

/** The values not deleted. */
export function liveValues(entries: Entries): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(entries).flatMap(([key, { v }]) => (v === null ? [] : [[key, v]])),
  )
}

/** Drops the live entries the mini app cannot read; deleted ones stay. */
export function cleanEntries<T>(app: PersonalData<T>, entries: Entries): Entries {
  const known = new Map(Object.entries(app.toValues(app.fromValues(liveValues(entries)))))
  return Object.fromEntries(
    Object.entries(entries).flatMap(([key, entry]): [string, Entry][] => {
      if (entry.v === null) return [[key, entry]]
      return known.has(key) ? [[key, { v: known.get(key), at: entry.at }]] : []
    }),
  )
}

/** The entries after a change; only what changed gets a new time. */
export function stampEntries(
  entries: Entries,
  values: Record<string, unknown>,
  now: number,
): Entries {
  const next = new Map(Object.entries(entries))
  const wanted = new Map(Object.entries(values))
  for (const key of new Set([...next.keys(), ...wanted.keys()])) {
    const old = next.get(key)
    const v = wanted.get(key) ?? null
    if (old ? text(old.v) === text(v) : v === null) continue
    next.set(key, { v, at: Math.max(now, (old?.at ?? 0) + 1) })
  }
  return Object.fromEntries(next)
}

/** The later of two changes; at the same time the same one, whichever is asked first. */
const later = (a: Entry, b: Entry) =>
  a.at !== b.at ? (a.at > b.at ? a : b) : text(a.v) >= text(b.v) ? a : b

/** Two copies as one: entry by entry, the later change wins. */
export function mergeEntries(a: Entries, b: Entries): Entries {
  const merged = new Map(Object.entries(a))
  for (const [key, entry] of Object.entries(b)) {
    const other = merged.get(key)
    merged.set(key, other ? later(other, entry) : entry)
  }
  return Object.fromEntries(merged)
}

/** Brings a backup back: it adds what is missing and never deletes. */
export function restoreEntries(entries: Entries, backup: Entries, now: number): Entries {
  const back = new Map<string, Entry>()
  const current = new Map(Object.entries(entries))
  for (const [key, entry] of Object.entries(backup)) {
    if (entry.v === null) continue
    const old = current.get(key)
    // Deleted since: asked for again now, so it must win over the deletion.
    back.set(key, old?.v === null ? { v: entry.v, at: Math.max(now, old.at + 1) } : entry)
  }
  return mergeEntries(entries, Object.fromEntries(back))
}

/** How many values differ between two copies. */
export function countChanges(before: Entries, after: Entries): number {
  const old = new Map(Object.entries(liveValues(before)))
  const next = new Map(Object.entries(liveValues(after)))
  return [...new Set([...old.keys(), ...next.keys()])].filter(
    (key) => text(old.get(key)) !== text(next.get(key)),
  ).length
}

// --- Backup file ---

const BACKUP_KIND = 'wsb-backup'
const BACKUP_VERSION = 1

export interface Backup {
  /** ISO instant. */
  savedAt: string
  /** Entries by mini app. */
  data: Record<string, Entries>
}

/** The text of a backup file, with the live entries alone. */
export function createBackup(data: Record<string, Entries>, savedAt: string): string {
  const live = Object.entries(data).map(([id, entries]) => [
    id,
    Object.fromEntries(Object.entries(entries).filter(([, entry]) => entry.v !== null)),
  ])
  return JSON.stringify(
    { kind: BACKUP_KIND, version: BACKUP_VERSION, savedAt, data: Object.fromEntries(live) },
    null,
    1,
  )
}

export type BackupError = 'unreadable' | 'newer'

/** Reads a backup file's text. */
export function parseBackup(file: string): Backup | BackupError {
  let value: unknown
  try {
    value = JSON.parse(file)
  } catch {
    return 'unreadable'
  }
  if (!isObject(value) || value.kind !== BACKUP_KIND || !Number.isInteger(value.version)) {
    return 'unreadable'
  }
  if ((value.version as number) > BACKUP_VERSION) return 'newer'
  const { savedAt, data } = value
  if (typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt)) || !isObject(data)) {
    return 'unreadable'
  }
  return {
    savedAt,
    data: Object.fromEntries(
      Object.entries(data).map(([id, entries]) => [id, parseEntries(entries)]),
    ),
  }
}
