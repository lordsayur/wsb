import { describe, expect, it, vi } from 'vitest'
import { QURAN_INDEX } from '../quran/index.js'
import { DOA_TEXTS } from './doa.js'
import { RECITATION_TEXTS, bundledAyah } from './index.js'
import {
  ayahsIn,
  fetchTextRows,
  isTextId,
  kindOf,
  tidyText,
  toBlocks,
  toTexts,
  validateText,
  withoutBasmalah,
  type TextBlock,
} from './text.js'

// specs/yasin-tahlil/spec.md — Editing: what an admin may keep, and how it is read.
const check = (blocks: unknown, kind: 'part' | 'doa' | 'own' = 'doa', title: unknown = {}) =>
  validateText({ title, blocks }, kind, QURAN_INDEX)
const one = (block: Record<string, unknown>) => check([{ id: 'a', ...block }])
const ALLAH = 'يَآ ٱللَّهُ'

describe('the booklet as kept', () => {
  it('comes back from the database unchanged, all sixteen', () => {
    const all = [...RECITATION_TEXTS, ...DOA_TEXTS]
    expect(all).toHaveLength(16)
    for (const { id, blocks } of all) {
      const content = { title: {}, hidden: false, blocks }
      const rows = JSON.parse(JSON.stringify([{ id, content }]))
      expect(toTexts(rows, QURAN_INDEX), id).toEqual([{ id, content }])
      expect(toBlocks(blocks, bundledAyah), id).not.toBeNull()
    }
  })
})

describe('validateText', () => {
  it('keeps no ayah as words', () => {
    const passage = { surah: 112, from: 1, to: 4 }
    expect(one({ passage, text: ALLAH })).toMatchObject({ ok: false, error: 'shape' })
    const kept = one({ passage, verses: [{ text: 'x' }], heading: 'x' })
    expect(kept.ok && kept.value.blocks).toEqual([{ id: 'a', passage }])
  })
  it('refuses an ayah that is not there', () => {
    const bad = [
      { surah: 0, from: 1, to: 1 },
      { surah: 115, from: 1, to: 1 },
      { surah: 112, from: 1, to: 5 },
      { surah: 112, from: 3, to: 2 },
      { surah: 112, from: '1', to: 2 },
      { surah: 112, from: 1, to: 1, firstWord: 0 },
      { surah: 112, from: 1, to: 1, firstWord: 3, lastWord: 2 },
    ]
    for (const passage of bad) expect(one({ passage })).toMatchObject({ error: 'passage', block: 'a' })
  })
  it('takes Arabic only, and says which piece is wrong', () => {
    for (const text of ['Ya Allah', `${ALLAH} <b>`, `${ALLAH} 3`]) {
      expect(one({ text })).toEqual({ ok: false, error: 'arabic', block: 'a' })
    }
    for (const text of ['', '  \n ', undefined, 5]) expect(one({ text })).toMatchObject({ error: 'empty' })
    expect(one({ text: 'ا'.repeat(12_001) })).toMatchObject({ error: 'long' })
  })
  it('keeps a count from 2 to 1000, and none for once', () => {
    const repeat = (value: unknown) => one({ text: ALLAH, repeat: value })
    expect(repeat(33)).toMatchObject({ value: { blocks: [{ repeat: 33 }] } })
    expect(repeat(1)).toMatchObject({ value: { blocks: [{ id: 'a', text: ALLAH }] } })
    for (const value of [0, -1, 1.5, 1001, '3', null]) expect(repeat(value)).toMatchObject({ error: 'repeat' })
  })
  it('refuses no pieces, too many, and an id twice', () => {
    expect(check([])).toMatchObject({ error: 'noBlocks' })
    expect(check(Array.from({ length: 301 }, (_, i) => ({ id: `a${i}`, text: ALLAH })))).toMatchObject({ error: 'tooMany' })
    expect(check([{ id: 'a', text: ALLAH }, { id: 'a', text: ALLAH }])).toMatchObject({ error: 'shape' })
    for (const value of [null, 'x', {}, { blocks: [null] }]) expect(validateText(value, 'doa', QURAN_INDEX).ok).toBe(false)
  })
  it('asks a Malay name of an own doa only, and never hides a part', () => {
    const blocks = [{ id: 'a', text: ALLAH }]
    expect(check(blocks, 'own', { en: 'Travel' })).toMatchObject({ error: 'title' })
    expect(check(blocks, 'own', { ms: '  Doa   Safar ', fr: 'x' })).toMatchObject({ value: { title: { ms: 'Doa Safar' } } })
    expect(check(blocks, 'own', { ms: 'x'.repeat(121) })).toMatchObject({ error: 'titleLong' })
    const hidden = (kind: 'part' | 'doa') => validateText({ hidden: true, title: { ms: 'X' }, blocks }, kind, QURAN_INDEX)
    expect(hidden('doa')).toMatchObject({ value: { hidden: true, title: { ms: 'X' } } })
    expect(hidden('part')).toMatchObject({ value: { hidden: false, title: {} } })
  })
  it('tidies what a phone pastes', () => {
    expect(tidyText(`\u200f ${ALLAH}\u00a0 ${ALLAH} \r\n\r\n ${ALLAH}\ufeff`)).toBe(`${ALLAH} ${ALLAH}\n${ALLAH}`)
  })
})

describe('reading a text', () => {
  const blocks: TextBlock[] = [
    { id: 'a', passage: { surah: 2, from: 286, to: 286, firstWord: 39, lastWord: 43 }, joined: true, repeat: 3 },
    { id: 'b', passage: { surah: 112, from: 1, to: 2 }, titled: true },
  ]
  it('takes the words of a passage from the corpus', () => {
    const [part, surah] = toBlocks(blocks, bundledAyah)!
    expect(part).toMatchObject({ id: 'a', joined: true, repeat: 3, verses: [{ ayah: 286, ends: false }] })
    expect(part!.verses![0]!.text.split(' ')).toHaveLength(5)
    expect(part!.heading).toBeUndefined()
    expect(surah).toMatchObject({ heading: { surah: 112, from: 1, to: 2 }, verses: [{ ends: true }, { ends: true }] })
  })
  it('gives nothing when an ayah or a word is missing', () => {
    expect(toBlocks([{ id: 'x', passage: { surah: 3, from: 1, to: 1 } }], bundledAyah)).toBeNull()
    expect(toBlocks([{ id: 'x', passage: { surah: 112, from: 1, to: 1, lastWord: 90 } }], bundledAyah)).toBeNull()
  })
  it('names every ayah it needs', () => {
    expect(ayahsIn(blocks)).toEqual([{ surah: 2, ayah: 286 }, { surah: 112, ayah: 1 }, { surah: 112, ayah: 2 }])
  })
  it('leaves out the basmalah of a first ayah, except where there is none', () => {
    expect(withoutBasmalah(112, 1, 'a b c d e f')).toBe('e f')
    for (const [surah, ayah] of [[1, 1], [9, 1], [112, 2]] as const) expect(withoutBasmalah(surah, ayah, 'a b c d e')).toBe('a b c d e')
  })
  it('knows the booklet from an own doa', () => {
    expect([kindOf('yasin'), kindOf('hajat'), kindOf('doa-safar')]).toEqual(['part', 'doa', 'own'])
    expect(['nisfuSyaban', 'doa-safar'].every(isTextId)).toBe(true)
    for (const id of ['', 'Doa', 'a b', '../x', 'a--b', 3, 'a'.repeat(81)]) expect(isTextId(id)).toBe(false)
  })
  it('drops rows it cannot read, and keeps the rest', () => {
    const good = { id: 'hajat', content: { title: {}, hidden: false, blocks: [{ id: 'a', text: ALLAH }] } }
    expect(toTexts([null, { id: 'hajat' }, { id: 'X Y', content: good.content }, good], QURAN_INDEX)).toEqual([good])
    expect(toTexts('no', QURAN_INDEX)).toEqual([])
  })
  it('asks for published texts only', async () => {
    const answer = vi.fn(async () => new Response('[]'))
    await fetchTextRows({ url: 'https://db.example', anonKey: 'k' }, answer as unknown as typeof fetch)
    expect(String((answer.mock.calls as unknown[][])[0]![0])).toContain('stage=eq.published')
    await expect(fetchTextRows({ url: '', anonKey: '' }, async () => new Response('{}', { status: 500 }))).rejects.toThrow()
  })
})
