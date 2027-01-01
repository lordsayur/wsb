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
  /** A title to show above the ayahs. */
  heading?: { surah: number; from: number; to: number }
  /** Opens with the basmalah, which is no ayah of its own here. */
  basmalah?: true
  verses?: readonly RecitationVerse[]
  /** What follows each ayah in place of its number: a star, or nothing. */
  marks?: 'star' | 'none'
  text?: string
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

/** The count after a tap (`1`) or an undo (`-1`); it stops at zero and at the target. */
export const stepRepeat = (target: number, count: number, by: number) =>
  clampTotal([{ name: '', target }], count + by)

export const repeatDone = (target: number, count: number) => count >= target

/** The blocks by paragraph. */
export function paragraphs(blocks: readonly RecitationBlock[]): RecitationBlock[][] {
  const all: RecitationBlock[][] = []
  for (const block of blocks) {
    const last = all.at(-1)
    if (block.joined && last) last.push(block)
    else all.push([block])
  }
  return all
}
