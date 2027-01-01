// specs/yasin-tahlil/spec.md — what stays on this device: how the text looks, the
// reader's place and today's counts.
import { isPaperChoice, type PaperChoice } from './paper'
import { normalizeHex } from './theme'

// --- The look: a cookie like the theme, so the first paint already has it ---

export const LOOK_COOKIE = 'wsb.reading'

/** Font sizes of the Arabic text, in rem. */
export const TEXT_SIZES = [1.35, 1.7, 2.1, 2.6, 3.2] as const

export interface ReadingLook {
  /** An index into `TEXT_SIZES`. */
  size: number
  /** Null until the reader picks one. */
  paper: PaperChoice | null
  /** The reader's own paper colour. */
  own: string
}
export const DEFAULT_LOOK: ReadingLook = { size: 1, paper: null, own: '#e8dcc8' }

export const clampSize = (size: number) =>
  Math.min(TEXT_SIZES.length - 1, Math.max(0, Math.trunc(size)))

export function parseLook(value: unknown): ReadingLook {
  const kept = (typeof value === 'object' ? value : null) as Record<keyof ReadingLook, unknown> | null
  return {
    size: Number.isFinite(kept?.size) ? clampSize(kept?.size as number) : DEFAULT_LOOK.size,
    paper: isPaperChoice(kept?.paper) ? kept.paper : null,
    own: normalizeHex(kept?.own) ?? DEFAULT_LOOK.own,
  }
}

// --- The place and the counts ---

export const RECITATION_KEY = 'wsb.recitation.v1'

export interface RecitationProgress {
  /** The `data-place` reached; empty at the start. */
  place: string
  /** By block. */
  counts: Record<string, number>
}
export const NO_RECITATION: RecitationProgress = { place: '', counts: {} }

/** The reader's own day, as YYYY-MM-DD. */
export const dayOf = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')

/** Counts of another day are gone; the place stays. */
export function parseRecitation(raw: string | null, today: string): RecitationProgress {
  let kept: Partial<Record<keyof RecitationProgress | 'day', unknown>> | null = null
  try {
    kept = JSON.parse(raw ?? 'null')
  } catch {
    // Damaged: from the start.
  }
  const counts =
    kept?.day === today && typeof kept.counts === 'object' && kept.counts ? kept.counts : {}
  return {
    place: typeof kept?.place === 'string' ? kept.place : '',
    counts: Object.fromEntries(
      Object.entries(counts).filter(([, count]) => Number.isInteger(count) && count > 0),
    ),
  }
}

export function readRecitation(): RecitationProgress {
  try {
    return parseRecitation(localStorage.getItem(RECITATION_KEY), dayOf(new Date()))
  } catch {
    return NO_RECITATION
  }
}

/** False when the device would not keep it. */
export function writeRecitation(progress: RecitationProgress): boolean {
  try {
    localStorage.setItem(RECITATION_KEY, JSON.stringify({ ...progress, day: dayOf(new Date()) }))
    return true
  } catch {
    return false
  }
}
