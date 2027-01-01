// specs/yasin-tahlil/spec.md — a recitation read in order: parts, their blocks, and how
// often a block is repeated. Pure rules; the text is data.
import { clampTotal } from './zikir.ts'

export type RecitationPartId = 'yasin' | 'doaYasin' | 'tahlil' | 'doaTahlil'

export interface RecitationVerse {
  surah: number
  ayah: number
  text: string
  /** False for the opening words of an ayah that goes on in the next block. */
  ends: boolean
}

/** One thing to recite: ayahs, or a text of the booklet. */
export interface RecitationBlock {
  /** Unique over all parts; what the reader's place and counts are kept by. */
  id: string
  /** What its writer calls it. */
  title?: string
  /** Which ayahs these are, to show above them. */
  heading?: { surah: number; from: number; to: number }
  /** Opens with the basmalah, which is no ayah of its own here. */
  basmalah?: true
  verses?: readonly RecitationVerse[]
  /** What follows each ayah in place of its number: a star, or nothing. */
  marks?: 'star' | 'none'
  text?: string
  /** Its text is the heading of what follows, and a place in the outline. */
  section?: true
  /** Who this wording is for, where the booklet has one in place of another. */
  note?: 'man' | 'woman' | 'otherNeed'
  /** Carries on in the paragraph of the block before it, as the booklet prints it. */
  joined?: true
  /** How many times in all; none for once. */
  repeat?: number
}

export interface RecitationPart<Id extends string = RecitationPartId> {
  id: Id
  blocks: readonly RecitationBlock[]
}

/** Some of a block's words, counted from one, that are recited more than once. */
export interface RepeatedWords {
  from: number
  to: number
  repeat: number
}

/** Adds one, in place of any it overlaps; they stay in the order of the words. */
export const addRepeat = (all: readonly RepeatedWords[], added: RepeatedWords): RepeatedWords[] =>
  [...all.filter(({ from, to }) => to < added.from || from > added.to), added].sort((a, b) => a.from - b.from)

/** Keeps each on its own words after the words around or inside it changed. */
export function moveRepeats(
  all: readonly RepeatedWords[],
  before: readonly string[],
  after: readonly string[],
): RepeatedWords[] {
  const shortest = Math.min(before.length, after.length)
  let start = 0
  while (start < shortest && before[start] === after[start]) start += 1
  let end = 0
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1
  const grown = after.length - before.length
  /** The last word that changed, as it was. */
  const last = before.length - end
  const moved: RepeatedWords[] = []
  for (const { from, to, repeat } of all) {
    const next = { from, to, repeat }
    if (from > last) next.from += grown
    else if (from > start) next.from = start + 1
    if (to > start) next.to = Math.max(to, last) + grown
    // Its words are gone, or two of them have become one.
    if (next.to >= next.from && next.from > (moved.at(-1)?.to ?? 0)) moved.push(next)
  }
  return moved
}

/** The count after a tap (`1`) or an undo (`-1`); it stops at zero and at the target. */
export const stepRepeat = (target: number, count: number, by: number) =>
  clampTotal([{ name: '', target }], count + by)

export const repeatDone = (target: number, count: number) => count >= target

/** The blocks by paragraph. */
export function paragraphs(blocks: readonly RecitationBlock[]): RecitationBlock[][] {
  const all: RecitationBlock[][] = []
  for (const block of blocks) {
    const last = all.at(-1)
    if (block.joined && last && !last[0]!.section) last.push(block)
    else all.push([block])
  }
  return all
}
