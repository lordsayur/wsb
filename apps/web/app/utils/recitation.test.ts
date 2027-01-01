import { describe, expect, it } from 'vitest'
import { RECITATION } from '@wsb/data/recitation'
import { DOA } from '@wsb/data/recitation/doa'
import { doaName, findPlace, passageName, readTexts } from './recitation'

// specs/yasin-tahlil/spec.md — places in a recitation.
describe('recitation places', () => {
  it('names a whole surah, some ayahs and one', () => {
    expect(passageName(112, 1, 4, 'ms')).toBe('Al-Ikhlas')
    expect(passageName(1, 1, 7, 'en')).toBe('Al-Fatihah')
    expect(passageName(2, 1, 5, 'ms')).toBe('Al-Baqarah 1–5')
    expect(passageName(2, 255, 255, 'ms')).toBe('Al-Baqarah 255')
  })
  it('finds an ayah and a text again, and nothing that is gone', () => {
    expect(findPlace(RECITATION, 'yasin-4:45')).toEqual({ part: 'yasin', verse: { surah: 36, ayah: 45 } })
    expect(findPlace(RECITATION, 'doaYasin-2.133')).toEqual({ part: 'doaYasin' })
    for (const gone of ['', 'yasin-4', 'yasin-4:99', 'doaYasin-3', 'doaYasin-2:1', 'x-1'])
      expect(findPlace(RECITATION, gone)).toBeNull()
  })
})

// specs/yasin-tahlil/spec.md — Editing: what admins published, as a reader gets it.
describe('published texts', () => {
  const A = 'يَآ ٱللَّهُ'
  const row = (id: string, more: Record<string, unknown> = {}) => ({
    id,
    content: { title: {}, hidden: false, blocks: [{ id: 'a', text: A }], ...more },
  })
  const ids = (rows: unknown) => readTexts(rows, {}).doa.map(({ id }) => id)

  it('is the booklet without any, or with what cannot be read', () => {
    const missing = row('hajat', { blocks: [{ id: 'a', passage: { surah: 3, from: 1, to: 1 } }] })
    for (const rows of [[], null, 'x', [row('tahlil', { blocks: [] })], [missing]]) {
      const { parts, doa } = readTexts(rows, {})
      expect(parts).toEqual(RECITATION)
      expect(doa.map(({ id, blocks }) => ({ id, blocks }))).toEqual(DOA)
    }
  })
  it('takes the place of the booklet text, and adds and hides doa', () => {
    const rows = [row('yasin'), row('selamat', { hidden: true }), row('doa-safar', { title: { ms: 'Doa Safar' } })]
    expect(readTexts(rows, {}).parts[0]!.blocks).toEqual([{ id: 'a', text: A }])
    expect(ids(rows)).toEqual([...DOA.map(({ id }) => id).filter((id) => id !== 'selamat'), 'doa-safar'])
  })
  it('keeps an ayah that came from the corpus', () => {
    const rows = [row('hajat', { blocks: [{ id: 'a', passage: { surah: 3, from: 1, to: 1 } }] })]
    const hajat = readTexts(rows, { '3:1': 'الٓمٓ' }).doa.find(({ id }) => id === 'hajat')!
    expect(hajat.blocks[0]!.verses).toEqual([{ surah: 3, ayah: 1, text: 'الٓمٓ', ends: true }])
  })
  it('finds a place again after its piece has moved', () => {
    const blocks = [{ id: 'new', text: A }, { id: 'yasin-4', passage: { surah: 36, from: 40, to: 50 } }]
    const { parts } = readTexts([row('yasin', { blocks })], {})
    expect(findPlace(parts, 'yasin-4:45')).toEqual({ part: 'yasin', verse: { surah: 36, ayah: 45 } })
    expect(findPlace(parts, 'yasin-2')).toBeNull()
  })
  it('names a doa in the reader language, else as the booklet or in Malay', () => {
    const t = (key: string) => key
    expect(doaName({ id: 'hajat', title: {} }, 'en', t)).toBe('doa.names.hajat')
    expect(doaName({ id: 'hajat', title: { en: 'For a need' } }, 'en', t)).toBe('For a need')
    expect(doaName({ id: 'doa-safar', title: { ms: 'Doa Safar' } }, 'ar', t)).toBe('Doa Safar')
  })
})
