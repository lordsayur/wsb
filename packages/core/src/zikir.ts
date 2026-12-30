// specs/tasbih/spec.md — the reader's zikir: a name and one or more limits, counted
// one after another.
import type { PersonalData } from './personalData.ts'

export interface ZikirLimit {
  /** May be empty when it is the only one. */
  name: string
  target: number
}
export interface Zikir {
  name: string
  limits: ZikirLimit[]
}
export interface ZikirItem extends Zikir {
  id: string
}
/** What the reader made or changed, by id; false for a sample they deleted. */
export type ZikirBook = Record<string, Zikir | false>

export const ZIKIR_NAME_MAX = 60
export const ZIKIR_TARGET_MAX = 9999
export const ZIKIR_LIMITS_MAX = 20
/** How many can be added; more may come together from two devices. */
export const ZIKIR_MAX = 50
const READ_MAX = 500

/** Ships with the app; the names belong to the shell's catalogues. */
export const ZIKIR_SAMPLES = [
  { id: 'tahlil', limits: [{ id: '', target: 100 }] },
  {
    id: 'fatimah',
    limits: [
      { id: 'subhanallah', target: 33 },
      { id: 'alhamdulillah', target: 33 },
      { id: 'allahuakbar', target: 34 },
    ],
  },
] as const

const isSample = (id: string) => ZIKIR_SAMPLES.some((sample) => sample.id === id)

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return ''
  return [...value.replace(/\s+/g, ' ').trim()].slice(0, ZIKIR_NAME_MAX).join('').trim()
}

/** Null unless it can be counted: named, with one limit or more, each valid. */
export function parseZikir(value: unknown): Zikir | null {
  const { name, limits } = (value ?? {}) as Record<string, unknown>
  if (!cleanName(name) || !Array.isArray(limits)) return null
  if (limits.length < 1 || limits.length > ZIKIR_LIMITS_MAX) return null
  const read = limits.map((limit) => ({
    name: cleanName(limit?.name),
    target: limit?.target as number,
  }))
  const valid = read.every(
    (limit) =>
      Number.isInteger(limit.target) &&
      limit.target >= 1 &&
      limit.target <= ZIKIR_TARGET_MAX &&
      (limit.name !== '' || read.length === 1),
  )
  return valid ? { name: cleanName(name), limits: read } : null
}

/** The samples as they stand, then the reader's own, oldest first. */
export function listZikir(book: ZikirBook, samples: readonly ZikirItem[]): ZikirItem[] {
  const own = new Map(Object.entries(book))
  return [
    ...samples.flatMap((sample) => {
      const changed = own.get(sample.id)
      return changed === false ? [] : [{ ...(changed ?? sample), id: sample.id }]
    }),
    ...[...own]
      .filter(([id]) => !isSample(id))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .flatMap(([id, zikir]) => (zikir ? [{ ...zikir, id }] : [])),
  ]
}

/** A deleted sample is remembered as such; anything else is simply gone. */
export function removeZikir(book: ZikirBook, id: string): ZikirBook {
  const rest = Object.fromEntries(Object.entries(book).filter(([key]) => key !== id))
  return isSample(id) ? { ...rest, [id]: false } : rest
}

/** One entry for each zikir. */
export const zikirData: PersonalData<ZikirBook> = {
  id: 'tasbih',
  toValues: (book) =>
    Object.fromEntries(Object.entries(book).map(([id, zikir]) => [`zikir/${id}`, zikir])),
  fromValues: (values) =>
    Object.fromEntries(
      Object.entries(values)
        .flatMap(([key, value]): [string, Zikir | false][] => {
          const id = /^zikir\/([a-z0-9-]{1,40})$/.exec(key)?.[1]
          if (!id) return []
          if (value === false) return isSample(id) ? [[id, false]] : []
          const zikir = parseZikir(value)
          return zikir ? [[id, zikir]] : []
        })
        .slice(0, READ_MAX),
    ),
}

// --- Counting ---

/** How far a zikir is, from all its counts together. */
export interface ZikirPosition {
  /** The limit being counted. */
  index: number
  count: number
  target: number
  complete: boolean
}

export const zikirTotal = (limits: readonly ZikirLimit[]) =>
  limits.reduce((sum, { target }) => sum + target, 0)

/** A whole number from zero to the end, also after the limits were changed. */
export const clampTotal = (limits: readonly ZikirLimit[], total: number) =>
  Number.isFinite(total) ? Math.min(zikirTotal(limits), Math.max(0, Math.trunc(total))) : 0

/** A limit reached hands over to the next at zero; the last one stays, complete. */
export function zikirPosition(limits: readonly ZikirLimit[], total: number): ZikirPosition {
  let left = clampTotal(limits, total)
  for (const [index, { target }] of limits.entries()) {
    if (left < target) return { index, count: left, target, complete: false }
    left -= target
  }
  const target = limits.at(-1)?.target ?? 0
  return { index: Math.max(0, limits.length - 1), count: target, target, complete: true }
}

/** The limit the latest count finished; null in the middle of one. */
export function limitReached(limits: readonly ZikirLimit[], total: number): number | null {
  let end = 0
  for (const [index, { target }] of limits.entries()) {
    end += target
    if (end === total) return index
  }
  return null
}

export interface ZikirReset {
  /** Which start it goes back to: this limit's, the one before's or the zikir's. */
  to: 'limit' | 'previous' | 'start'
  index: number
  total: number
}

/** Where a reset can go, nearest first; places that come to the same are one. */
export function resetChoices(limits: readonly ZikirLimit[], total: number): ZikirReset[] {
  const now = clampTotal(limits, total)
  const { index } = zikirPosition(limits, now)
  const startOf = (at: number) => zikirTotal(limits.slice(0, Math.max(0, at)))
  const near: ZikirReset[] = [
    { to: 'limit', index, total: startOf(index) },
    { to: 'previous', index: index - 1, total: startOf(index - 1) },
  ]
  const choices = near.filter((choice) => choice.total > 0 && choice.total < now)
  return now > 0 ? [...choices, { to: 'start', index: 0, total: 0 }] : []
}
