// specs/recitations/spec.md — a reader's own recitations: kept as personal data, and handed
// to someone else inside a link. Pure data; the shell decides where it goes.
import type { PersonalData } from '@wsb/core'
import { QURAN_INDEX } from '../quran/index.js'
import { isTextId, kindOf, validateText, type TextBlock, type TextContent } from './text.js'

export interface OwnRecitation {
  id: string
  /** Its one name is the title in `ms`, which every language falls back to. */
  content: TextContent
}

const random = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0')
/** Sorts by when it was made. */
export const newRecitationId = (now: number) => `r${now.toString(36)}-${random()}`
/** Counts of every text are kept together, so an id is not used twice anywhere. */
export const newBlockId = (now: number) => `n${now.toString(36)}${random()}`

/** The same recitation whatever its blocks are called, and with its fields in one order. */
const bare = ({ title, blocks }: TextContent) => ({
  title: title.ms ?? '',
  blocks: blocks.map(({ id: _, ...block }) =>
    Object.fromEntries(Object.entries(block).sort(([a], [b]) => (a < b ? -1 : 1))),
  ),
})
export const sameRecitation = (a: TextContent, b: TextContent) =>
  JSON.stringify(bare(a)) === JSON.stringify(bare(b))

/** One entry for each, so two devices can change different ones. Newest first. */
export const recitationData: PersonalData<OwnRecitation[]> = {
  id: 'recitations',
  toValues: (all) =>
    Object.fromEntries(all.map(({ id, content: { title, blocks } }) => [id, { title, blocks }])),
  fromValues: (values) =>
    Object.entries(values)
      .flatMap(([id, value]): OwnRecitation[] => {
        if (!isTextId(id) || kindOf(id) !== 'own') return []
        const checked = validateText(value, 'own', QURAN_INDEX)
        return checked.ok ? [{ id, content: checked.value }] : []
      })
      .sort((a, b) => (a.id < b.id ? 1 : -1)),
}

// --- In a link ---

const VERSION = 1
/** Far more than anyone types; a small code must not unfold into something endless. */
const UNPACKED_MAX = 2_000_000

async function through(bytes: BlobPart, stream: CompressionStream | DecompressionStream, max: number) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>).getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) {
      void reader.cancel()
      throw new Error('too large')
    }
    parts.push(value)
  }
  return new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer())
}

/** Letters that are safe after the `#` of an address. */
export async function packRecitation(content: TextContent): Promise<string> {
  const { title, blocks } = bare(content)
  const packed = await through(JSON.stringify([VERSION, title, blocks]), new CompressionStream('deflate-raw'), UNPACKED_MAX)
  let binary = ''
  for (const byte of packed) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Null for anything that is not a whole, valid recitation. Its blocks get new ids. */
export async function unpackRecitation(code: string, now: number): Promise<TextContent | null> {
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(binary, (letter) => letter.charCodeAt(0))
    const text = new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'), UNPACKED_MAX))
    const [version, title, blocks] = JSON.parse(text) as [unknown, unknown, unknown]
    if (version !== VERSION || !Array.isArray(blocks)) return null
    const named = blocks.map((block: TextBlock) => ({ ...block, id: newBlockId(now) }))
    const checked = validateText({ title: { ms: title }, blocks: named }, 'own', QURAN_INDEX)
    return checked.ok ? checked.value : null
  } catch {
    return null
  }
}
