// specs/yasin-tahlil/spec.md (Editing) — a text as it is kept: the booklet's in the
// bundle, an admin's in the database. An ayah is only ever a reference, so its words
// always come from the corpus. No vendor types and no secrets.
//
// The `admin` function (Deno) loads this too, so it imports nothing relative.
// `Validation` is restated for the same reason as in `../notifications.ts`.
import type { QuranIndex, RecitationBlock, RecitationVerse, RepeatedWords } from '@wsb/core'

export const PART_IDS = ['yasin', 'doaYasin', 'tahlil', 'doaTahlil'] as const
export const DOA_IDS = [
  'kanzulArasy',
  'sultan',
  'selamat',
  'kesyukuran',
  'jamuan',
  'tolakBala',
  'hajat',
  'nisfuSyaban',
  'akhirTahun',
  'awalTahun',
  'istikharah',
  'penutup',
] as const
export type DoaId = (typeof DOA_IDS)[number]

export const TEXT_LOCALES = ['ms', 'en', 'ms-Arab', 'ar'] as const
export type TextLocale = (typeof TEXT_LOCALES)[number]

/** Ayahs of one surah, in order; the first and the last may be only some of their words. */
export interface Passage {
  surah: number
  from: number
  to: number
  /** The word of the first ayah it starts at, counted from one. */
  firstWord?: number
  /** The word of the last ayah it stops after. */
  lastWord?: number
}

export const NOTES = ['man', 'woman', 'otherNeed'] as const
export const MARKS = ['star', 'none'] as const

/** One piece of a text: words, or ayahs. */
export interface TextBlock {
  /** What counts and the reader's place are kept by; it never changes. */
  id: string
  title?: string
  text?: string
  /**
   * The text is a heading that the outline lists. It is kept as text so that an app from
   * before headings shows it as words instead of refusing the whole recitation.
   */
  section?: true
  passage?: Passage
  /** The passage has its surah and ayahs above it. */
  titled?: true
  /** What follows an ayah in place of its number. */
  marks?: (typeof MARKS)[number]
  basmalah?: true
  note?: (typeof NOTES)[number]
  joined?: true
  /** How often the whole block is recited; never together with `repeats`. */
  repeat?: number
  /** Only some of its words, in order and apart from each other. */
  repeats?: RepeatedWords[]
}

export interface TextContent {
  /** Empty for the booklet's name. */
  title: Partial<Record<TextLocale, string>>
  /** Not shown to readers. */
  hidden: boolean
  blocks: TextBlock[]
}

export const TEXT_MAX = 12_000
export const BLOCKS_MAX = 300
export const REPEAT_MAX = 1000
export const TITLE_MAX = 120
/** More than the words of the longest surah. */
const WORDS_MAX = 20_000

export type TextKind = 'part' | 'doa' | 'own'
const has = (list: readonly string[], value: string) => list.includes(value)
/** The booklet's are known by name; any other is an admin's own doa or a reader's recitation. */
export const kindOf = (id: string): TextKind =>
  has(PART_IDS, id) ? 'part' : has(DOA_IDS, id) ? 'doa' : 'own'

const TEXT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const isTextId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length <= 80 &&
  (kindOf(value) !== 'own' || TEXT_ID.test(value))

// --- To what is read ---

/** The corpus' text of an ayah, without the basmalah a surah opens with. */
export type AyahLookup = (surah: number, ayah: number) => string | undefined

/** The corpus has the basmalah inside the first ayah of every surah but these. */
export const withoutBasmalah = (surah: number, ayah: number, text: string) =>
  ayah === 1 && surah !== 1 && surah !== 9 ? text.split(' ').slice(4).join(' ') : text

function versesOf(passage: Passage, lookup: AyahLookup): RecitationVerse[] | null {
  const { surah, from, to, firstWord = 1, lastWord } = passage
  const verses: RecitationVerse[] = []
  for (let ayah = from; ayah <= to; ayah += 1) {
    const words = lookup(surah, ayah)?.split(' ')
    if (!words) return null
    const start = ayah === from ? firstWord - 1 : 0
    const end = ayah === to && lastWord !== undefined ? lastWord : words.length
    if (end > words.length || start >= end) return null
    verses.push({ surah, ayah, text: words.slice(start, end).join(' '), ends: end === words.length })
  }
  return verses
}

/** Words with the space or the new line that follows each. */
const wordsOf = (text: string) => text.match(/\S+\s*/g) ?? []
/** How many words a text has, as `repeats` counts them. */
export const textWords = (text: string) => wordsOf(tidyText(text)).map((word) => word.trim())

/** Some words of the verses, with each verse only as far as they reach. */
function versesBetween(verses: readonly RecitationVerse[], from: number, to: number): RecitationVerse[] {
  let before = 0
  return verses.flatMap((verse) => {
    const words = verse.text.split(' ')
    const [start, end] = [Math.max(0, from - 1 - before), Math.min(words.length, to - before)]
    before += words.length
    if (start >= end) return []
    return [{ ...verse, text: words.slice(start, end).join(' '), ends: verse.ends && end === words.length }]
  })
}

/**
 * A block with repeated words as pieces of one paragraph, each with a count of its own. A
 * piece is named after its first word. Null when the words are not there.
 */
function split(block: RecitationBlock, repeats: readonly RepeatedWords[]): RecitationBlock[] | null {
  const { title, heading, basmalah, note, joined, ...rest } = block
  const words = block.text === undefined ? null : wordsOf(block.text)
  const count = words?.length ?? block.verses!.reduce((sum, { text }) => sum + text.split(' ').length, 0)
  if (repeats.at(-1)!.to > count) return null
  const runs: { from: number; to: number; repeat?: number }[] = []
  let next = 1
  for (const run of repeats) {
    if (run.from > next) runs.push({ from: next, to: run.from - 1 })
    runs.push(run)
    next = run.to + 1
  }
  if (next <= count) runs.push({ from: next, to: count })
  return runs.map(({ from, to, repeat }, i) => ({
    ...rest,
    id: from === 1 ? block.id : `${block.id}.${from}`,
    ...(i === 0 ? { title, heading, basmalah, note, joined } : { joined: true as const }),
    ...(repeat ? { repeat } : {}),
    ...(words
      ? {
          // A new line goes to what it opens, so that a counter stays beside its words.
          text: (words[from - 2]?.includes('\n') ? '\n' : '') + words.slice(from - 1, to).join('').trimEnd(),
        }
      : { verses: versesBetween(block.verses!, from, to) }),
  }))
}

/** Null when an ayah is missing: a text is shown whole or not at all. */
export function toBlocks(blocks: readonly TextBlock[], lookup: AyahLookup): RecitationBlock[] | null {
  const all: RecitationBlock[] = []
  for (const { passage, titled, repeats, ...kept } of blocks) {
    let block: RecitationBlock = kept
    if (passage) {
      const verses = versesOf(passage, lookup)
      if (!verses) return null
      const { surah, from, to } = passage
      block = { ...kept, ...(titled ? { heading: { surah, from, to } } : {}), verses }
    }
    const pieces = repeats?.length ? split(block, repeats) : [block]
    if (!pieces) return null
    all.push(...pieces)
  }
  return all
}

/** Every ayah these blocks name. */
export const ayahsIn = (blocks: readonly TextBlock[]) =>
  blocks.flatMap(({ passage }) =>
    passage
      ? Array.from({ length: passage.to - passage.from + 1 }, (_, i) => ({
          surah: passage.surah,
          ayah: passage.from + i,
        }))
      : [],
  )

// --- From an admin, or from the database ---

export type TextProblem =
  | 'shape'
  | 'title'
  | 'titleLong'
  | 'noBlocks'
  | 'tooMany'
  | 'empty'
  | 'arabic'
  | 'long'
  | 'passage'
  | 'repeat'
export type Validation<T> =
  | { ok: true; value: T }
  | { ok: false; error: TextProblem; block?: string }

/** Arabic letters and marks, Jawi included, with the booklet's own punctuation. */
const ARABIC = /^[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufdf0-\ufdff\s.:…()«»!-]+$/
/** Pasted along with a text and seen by nobody. */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g

/** One space between words, and no empty line or space at either end. */
export const tidyText = (value: string) =>
  value
    .replace(INVISIBLE, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')

const whole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

function readPassage(value: unknown, index: QuranIndex): Passage | null {
  const { surah, from, to, firstWord, lastWord } = (value ?? {}) as Record<string, unknown>
  if (!whole(surah, 1, index.suras.length)) return null
  const last = index.suras[surah - 1]!.ayahs
  if (!whole(from, 1, last) || !whole(to, from, last)) return null
  const passage: Passage = { surah, from, to }
  // How many words an ayah has is for `toBlocks`, which holds the corpus.
  if (firstWord !== undefined) {
    if (!whole(firstWord, 1, 200)) return null
    passage.firstWord = firstWord
  }
  if (lastWord !== undefined) {
    if (!whole(lastWord, from === to ? (passage.firstWord ?? 1) : 1, 200)) return null
    passage.lastWord = lastWord
  }
  return passage
}

/** Null when they overlap, are out of order or go past `words`, where that is known. */
function readRepeats(value: unknown, words: number): RepeatedWords[] | null {
  if (!Array.isArray(value)) return null
  const all: RepeatedWords[] = []
  for (const item of value) {
    const { from, to, repeat } = (item ?? {}) as Record<string, unknown>
    if (!whole(from, (all.at(-1)?.to ?? 0) + 1, words) || !whole(to, from, words)) return null
    if (!whole(repeat, 1, REPEAT_MAX)) return null
    all.push({ from, to, repeat })
  }
  return all.filter(({ repeat }) => repeat > 1)
}

/** Only known fields come through, so an ayah typed by hand has nowhere to go. */
export function validateText(value: unknown, kind: TextKind, index: QuranIndex): Validation<TextContent> {
  const input = (value ?? {}) as Partial<Record<keyof TextContent, unknown>>
  if (!Array.isArray(input.blocks)) return { ok: false, error: 'shape' }

  const title: TextContent['title'] = {}
  if (kind !== 'part') {
    for (const locale of TEXT_LOCALES) {
      const name = (input.title as Record<string, unknown> | undefined)?.[locale]
      const text = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
      if (text.length > TITLE_MAX) return { ok: false, error: 'titleLong' }
      if (text) title[locale] = text
    }
    if (kind === 'own' && !title.ms) return { ok: false, error: 'title' }
  }

  if (input.blocks.length === 0) return { ok: false, error: 'noBlocks' }
  if (input.blocks.length > BLOCKS_MAX) return { ok: false, error: 'tooMany' }
  const seen = new Set<string>()
  const blocks: TextBlock[] = []
  for (const item of input.blocks) {
    const raw = (item ?? {}) as Partial<Record<keyof TextBlock, unknown>>
    const { id } = raw
    if (typeof id !== 'string' || !/^[\w-]{1,80}$/.test(id) || seen.has(id)) {
      return { ok: false, error: 'shape' }
    }
    seen.add(id)
    const fail = (error: TextProblem) => ({ ok: false, error, block: id }) as const
    if (raw.section === true) {
      // The booklet's four parts are an outline already.
      if (kind === 'part' || raw.passage !== undefined) return fail('shape')
      const text = typeof raw.text === 'string' ? tidyText(raw.text).replace(/\n/g, ' ') : ''
      if (!text) return fail('empty')
      if (text.length > TITLE_MAX) return fail('titleLong')
      blocks.push({ id, text, section: true })
      continue
    }
    const block: TextBlock = { id }
    if (raw.passage !== undefined) {
      if (raw.text !== undefined) return fail('shape')
      const passage = readPassage(raw.passage, index)
      if (!passage) return fail('passage')
      block.passage = passage
      if (raw.titled === true) block.titled = true
      if (has(MARKS, raw.marks as string)) block.marks = raw.marks as TextBlock['marks']
    } else {
      const text = typeof raw.text === 'string' ? tidyText(raw.text) : ''
      if (!text) return fail('empty')
      if (text.length > TEXT_MAX) return fail('long')
      // The booklet is Arabic; what people write themselves may explain or translate.
      if (kind !== 'own' && !ARABIC.test(text)) return fail('arabic')
      block.text = text
    }
    const name = typeof raw.title === 'string' ? tidyText(raw.title).replace(/\n/g, ' ') : ''
    if (name.length > TITLE_MAX) return fail('titleLong')
    if (name) block.title = name
    if (raw.basmalah === true) block.basmalah = true
    if (has(NOTES, raw.note as string)) block.note = raw.note as TextBlock['note']
    if (raw.joined === true) block.joined = true
    if (raw.repeat !== undefined) {
      if (!whole(raw.repeat, 1, REPEAT_MAX)) return fail('repeat')
      if (raw.repeat > 1) block.repeat = raw.repeat
    }
    if (raw.repeats !== undefined) {
      // How many words the ayahs have is for `toBlocks`, which holds the corpus.
      const repeats = readRepeats(raw.repeats, block.text ? textWords(block.text).length : WORDS_MAX)
      if (!repeats || (block.repeat && repeats.length)) return fail('repeat')
      if (repeats.length) block.repeats = repeats
    }
    blocks.push(block)
  }
  return { ok: true, value: { title, hidden: kind !== 'part' && input.hidden === true, blocks } }
}

// --- The public read ---

export interface PublishedText {
  id: string
  content: TextContent
}

/** Rows (from the database or a device's copy) to texts; bad ones are dropped. */
export function toTexts(rows: unknown, index: QuranIndex): PublishedText[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((value) => {
    const { id, content } = (value ?? {}) as { id?: unknown; content?: unknown }
    if (!isTextId(id)) return []
    const checked = validateText(content, kindOf(id), index)
    return checked.ok ? [{ id, content: checked.value }] : []
  })
}

/** What admins have published, oldest first. Row-level security keeps drafts out. */
export async function fetchTextRows(
  { url, anonKey }: { url: string; anonKey: string },
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<unknown[]> {
  const params = new URLSearchParams({
    select: 'id,content',
    stage: 'eq.published',
    order: 'created_at,id',
  })
  const response = await fetchImpl(`${url}/rest/v1/recitation_texts?${params}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  })
  if (!response.ok) throw new Error(`recitation_texts: ${response.status}`)
  const rows: unknown = await response.json()
  if (!Array.isArray(rows)) throw new Error('recitation_texts: not a list')
  return rows
}
