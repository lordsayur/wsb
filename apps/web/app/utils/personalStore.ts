// specs/personal-data/spec.md — each mini app's entries on this device. A new mini
// app adds one line to PERSONAL_STORES and is saved, backed up and restored.
import {
  UNKNOWN_TIME,
  ZIKIR_SAMPLES,
  cleanEntries,
  fastingData,
  favouriteMosques,
  listZikir,
  parseEntries,
  parseFastingLog,
  stampEntries,
  zikirData,
  type Entries,
  type FastingLog,
  type PersonalData,
  type ZikirBook,
} from '@wsb/core'
import { recitationData, type OwnRecitation } from '@wsb/data/recitation/own'

export interface PersonalStore<T> {
  data: PersonalData<T>
  icon: string
  /** The mini app's name, as a translation key. */
  name: string
  /** What it holds, as a translation key and its numbers. */
  detail: (data: T) => { key: string; numbers: Record<string, number> }
  /** Where an earlier version kept it. */
  legacy: { keys: string[]; read: (values: (string | null)[]) => T }
}

export const fastingStore: PersonalStore<FastingLog> = {
  data: fastingData,
  icon: 'lucide:calendar-check',
  name: 'fasting.title',
  detail: ({ years, repayments }) => ({
    key: 'data.fasting',
    numbers: { years: years.length, days: repayments.length },
  }),
  legacy: {
    keys: ['wsb.fasting.v1'],
    read: ([log]) => parseFastingLog(JSON.parse(log ?? 'null')),
  },
}

export const tasbihStore: PersonalStore<ZikirBook> = {
  data: zikirData,
  icon: 'lucide:circle-dot-dashed',
  name: 'zikir.title',
  // The samples count too, whatever their names.
  detail: (book) => ({
    key: 'data.zikir',
    numbers: {
      count: listZikir(book, ZIKIR_SAMPLES.map(({ id }) => ({ id, name: '', limits: [] }))).length,
    },
  }),
  legacy: { keys: [], read: () => ({}) },
}

export const favouriteStore: PersonalStore<string[]> = {
  data: favouriteMosques,
  icon: 'lucide:star',
  name: 'mosques.title',
  detail: (ids) => ({ key: 'data.mosques', numbers: { count: ids.length } }),
  legacy: { keys: [], read: () => [] },
}

export const recitationStore: PersonalStore<OwnRecitation[]> = {
  data: recitationData,
  icon: 'lucide:notebook-text',
  name: 'recitations.title',
  detail: (all) => ({ key: 'data.recitations', numbers: { count: all.length } }),
  legacy: { keys: [], read: () => [] },
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PERSONAL_STORES: readonly PersonalStore<any>[] = [
  fastingStore,
  tasbihStore,
  favouriteStore,
  recitationStore,
]

export const storageKey = (id: string) => `wsb.data.${id}`

/** What could not be saved, kept until the app closes. */
const unsaved = new Map<string, Entries>()
let askedToPersist = false

/** Told in this tab whenever entries change; other tabs hear the storage event. */
export const PERSONAL_EVENT = 'wsb:personal'
export interface PersonalChange {
  id: string
  by: 'reader' | 'sync'
}

/** False when the device would not keep it. */
export function writeEntries(
  id: string,
  entries: Entries,
  by: PersonalChange['by'] = 'reader',
): boolean {
  const kept = store(id, entries)
  globalThis.dispatchEvent?.(
    new CustomEvent<PersonalChange>(PERSONAL_EVENT, { detail: { id, by } }),
  )
  return kept
}

function store(id: string, entries: Entries): boolean {
  try {
    localStorage.setItem(storageKey(id), JSON.stringify(entries))
    unsaved.delete(id)
  } catch {
    unsaved.set(id, entries)
    return false
  }
  if (!askedToPersist) {
    askedToPersist = true
    // Ask the browser not to clear it when space runs low; it may refuse.
    void navigator.storage?.persist?.().catch(() => false)
  }
  return true
}

export function readEntries<T>({ data, legacy }: PersonalStore<T>): Entries {
  const kept = unsaved.get(data.id)
  if (kept) return kept
  try {
    const stored = localStorage.getItem(storageKey(data.id))
    if (stored !== null) return cleanEntries(data, parseEntries(JSON.parse(stored)))
    const old = legacy.keys.map((key) => localStorage.getItem(key))
    if (old.every((value) => value === null)) return {}
    const entries = stampEntries({}, data.toValues(legacy.read(old)), UNKNOWN_TIME)
    // The old copy goes only once the new one is safe.
    if (store(data.id, entries)) for (const key of legacy.keys) localStorage.removeItem(key)
    return entries
  } catch {
    return {}
  }
}
