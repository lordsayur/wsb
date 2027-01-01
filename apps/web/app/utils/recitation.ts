// specs/yasin-tahlil/spec.md — the texts a reader gets, and names of places in them.
import { formatNumber, type RecitationBlock, type RecitationPart, type RecitationPartId } from '@wsb/core'
import { QURAN_INDEX } from '@wsb/data/quran/index'
import { RECITATION, bundledAyah } from '@wsb/data/recitation'
import { DOA } from '@wsb/data/recitation/doa'
import { kindOf, toBlocks, toTexts, type TextContent } from '@wsb/data/recitation/text'

/**
 * A surah by its name; some of its ayahs with their numbers. The name is what it is called
 * when recited, so it is not translated into English.
 */
export function passageName(surah: number, from: number, to: number, locale: string): string {
  const sura = QURAN_INDEX.suras[surah - 1]!
  const name = locale === 'ar' || locale === 'ms-Arab' ? sura.ar : sura.ms
  if (from === 1 && to === sura.ayahs) return name
  const n = (value: number) => formatNumber(value, locale)
  return `${name} ${from === to ? n(from) : `${n(from)}–${n(to)}`}`
}

/** A surah opens with it, but At-Tawbah has none and in Al-Fatihah it is the first ayah. */
export const opensWithBasmalah = ({ surah, from }: { surah: number; from: number }) =>
  (from === 1 && surah !== 1 && surah !== 9) || undefined

type Translate = (key: string, named: Record<string, unknown>, plural?: number) => string
/** The small line that says which ayahs these are: with the surah, or only their numbers. */
export function passageNote(
  { surah, from, to }: { surah: number; from: number; to: number },
  locale: string,
  t: Translate,
  withSurah = true,
): string {
  const n = (value: number) => formatNumber(value, locale)
  const verses = t('recitation.verses', { range: from === to ? n(from) : `${n(from)}–${n(to)}` }, to - from + 1)
  const last = QURAN_INDEX.suras[surah - 1]!.ayahs
  return withSurah ? `${t('recitation.surah', { name: passageName(surah, 1, last, locale) })} · ${verses}` : verses
}

export interface RecitationPlace {
  part: RecitationPartId
  /** The ayah, when the place is one. */
  verse?: { surah: number; ayah: number }
}

/** What a stored place points at; null when the text no longer has it. */
export function findPlace(parts: readonly RecitationPart[], place: string): RecitationPlace | null {
  const [id, ayah] = place.split(':')
  for (const part of parts) {
    const block = part.blocks.find((item) => item.id === id)
    if (!block) continue
    if (!block.verses) return ayah === undefined ? { part: part.id } : null
    const verse = block.verses.find((item) => String(item.ayah) === ayah)
    return verse ? { part: part.id, verse: { surah: verse.surah, ayah: verse.ayah } } : null
  }
  return null
}

export interface Doa {
  id: string
  title: TextContent['title']
  blocks: readonly RecitationBlock[]
}

/**
 * The texts to read: the booklet's, with what admins published in their place and their
 * own doa after the twelve. A published text that cannot be read whole counts as none.
 */
export function readTexts(rows: unknown, ayahs: Readonly<Record<string, string>>) {
  const published = new Map(
    toTexts(rows, QURAN_INDEX).flatMap(({ id, content }) => {
      const blocks = toBlocks(content.blocks, (surah, ayah) => bundledAyah(surah, ayah) ?? ayahs[`${surah}:${ayah}`])
      return blocks ? [[id, { ...content, blocks }] as const] : []
    }),
  )
  const parts = RECITATION.map((part) => ({ id: part.id, blocks: published.get(part.id)?.blocks ?? part.blocks }))
  const all = [
    ...DOA.map(({ id, blocks }) => ({ id: id as string, ...(published.get(id) ?? { title: {}, hidden: false, blocks }) })),
    ...[...published].filter(([id]) => kindOf(id) === 'own').map(([id, text]) => ({ id, ...text })),
  ]
  const doa: Doa[] = all.filter(({ hidden }) => !hidden).map(({ id, title, blocks }) => ({ id, title, blocks }))
  return { parts, doa }
}

/** An admin's name for it in this language, else the booklet's, else the Malay one. */
export function doaName({ id, title }: Pick<Doa, 'id' | 'title'>, locale: string, t: (key: string) => string): string {
  const own = (title as Record<string, string | undefined>)[locale]
  return own ?? (kindOf(id) === 'doa' ? t(`doa.names.${id}`) : (title.ms ?? id))
}
