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

// specs/recitations/spec.md — blocks: a title, and repeating some of the words.
describe('a block of one\'s own', () => {
  const mine = (block: Record<string, unknown>) => check([{ id: 'a', ...block }], 'own', { ms: 'X' })
  const at = (from: number, to: number, repeat = 3) => ({ from, to, repeat })
  it('takes any writing and a title; the booklet stays Arabic', () => {
    expect(mine({ title: ' Niat \n pagi ', text: 'Sengaja aku 3' })).toMatchObject({
      value: { blocks: [{ title: 'Niat pagi', text: 'Sengaja aku 3' }] },
    })
    expect(one({ text: 'Sengaja' })).toMatchObject({ error: 'arabic' })
    expect(mine({ title: 'x'.repeat(121), text: ALLAH })).toMatchObject({ error: 'titleLong', block: 'a' })
  })
  it('refuses repeated words that are not there, overlap or come with a whole repeat', () => {
    const text = 'a b c d'
    expect(mine({ text, repeats: [at(1, 1), at(3, 4, 1)] })).toMatchObject({ value: { blocks: [{ repeats: [at(1, 1)] }] } })
    expect(mine({ text, repeats: [] })).toMatchObject({ value: { blocks: [{ id: 'a', text }] } })
    for (const repeats of ['x', [null], [at(0, 1)], [at(4, 5)], [at(2, 1)], [at(1, 2), at(2, 3)], [at(1, 1, 1001)]]) {
      expect(mine({ text, repeats }), JSON.stringify(repeats)).toMatchObject({ error: 'repeat' })
    }
    expect(mine({ text, repeat: 3, repeats: [at(1, 1)] })).toMatchObject({ error: 'repeat' })
  })
  it('keeps a heading as one line of text and nothing else, but not inside a booklet part', () => {
    const heading = { text: ' Doa \n pagi ', section: true }
    expect(mine({ ...heading, title: 'T', repeat: 3, joined: true })).toMatchObject({
      value: { blocks: [{ id: 'a', text: 'Doa pagi', section: true }] },
    })
    const kept = mine(heading)
    expect(kept.ok && Object.keys(kept.value.blocks[0]!)).toEqual(['id', 'text', 'section'])
    expect(mine({ ...heading, text: ' ' })).toMatchObject({ error: 'empty' })
    expect(mine({ ...heading, text: 'x'.repeat(121) })).toMatchObject({ error: 'titleLong' })
    expect(check([{ id: 'a', ...heading }], 'doa', {})).toMatchObject({ ok: true })
    expect(check([{ id: 'a', ...heading }], 'part', {})).toMatchObject({ error: 'shape' })
  })
  it('splits into pieces of one paragraph without losing a word or a line', () => {
    const pieces = toBlocks([{ id: 'a', title: 'T', text: 'a b\nc d\ne', repeats: [at(3, 3, 7), at(4, 4)] }], bundledAyah)!
    expect(pieces.map(({ id, text, repeat, joined, title }) => [id, text, repeat, joined, title])).toEqual([
      ['a', 'a b', undefined, undefined, 'T'],
      ['a.3', '\nc', 7, true, undefined],
      ['a.4', 'd', 3, true, undefined],
      ['a.5', '\ne', undefined, true, undefined],
    ])
  })
  it('splits ayahs in their middle and across two', () => {
    const passage = { surah: 112, from: 1, to: 2 }
    const whole = toBlocks([{ id: 'a', passage }], bundledAyah)![0]!.verses!.map(({ text }) => text).join(' ')
    const pieces = toBlocks([{ id: 'a', passage, titled: true, repeats: [at(4, 5)] }], bundledAyah)!
    expect(pieces.flatMap(({ verses }) => verses!.map(({ text }) => text)).join(' ')).toBe(whole)
    expect(pieces.map(({ verses }) => verses!.map(({ ayah, ends }) => [ayah, ends]))).toEqual([
      [[1, false]],
      [[1, true], [2, false]],
      [[2, true]],
    ])
    expect(pieces.map(({ heading }) => !!heading)).toEqual([true, false, false])
    expect(toBlocks([{ id: 'a', passage, repeats: [at(4, 50)] }], bundledAyah)).toBeNull()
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
