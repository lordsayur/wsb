import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RECITATION } from '@wsb/data/recitation'
import { DOA, DOA_IDS } from '@wsb/data/recitation/doa'
import { RECITATION_VERSES } from '@wsb/data/recitation/verses'

// specs/yasin-tahlil/spec.md — the text: every ayah as in the corpus, every count as in
// the booklet.
const corpus: Record<string, string> = Object.assign(
  {},
  ...Array.from({ length: 30 }, (_, i) =>
    JSON.parse(
      readFileSync(
        new URL(`../../public/quran/juz-${String(i + 1).padStart(2, '0')}.json`, import.meta.url),
        'utf8',
      ),
    ),
  ),
)
const part = (id: string) => RECITATION.find((item) => item.id === id)!.blocks

describe('recitation text', () => {
  it('has the four parts in order, and no id twice', () => {
    expect(RECITATION.map(({ id }) => id)).toEqual(['yasin', 'doaYasin', 'tahlil', 'doaTahlil'])
    const ids = RECITATION.flatMap(({ blocks }) => blocks.map(({ id }) => id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('copies every ayah from the corpus, without its basmalah', () => {
    for (const [ref, text] of Object.entries(RECITATION_VERSES)) {
      const whole = corpus[ref]!
      const opens = ref.endsWith(':1') && ref !== '1:1'
      expect(opens ? whole.split(' ').slice(4).join(' ') : whole, ref).toBe(text)
    }
  })

  it('recites Yasin from 1 to 83', () => {
    const yasin = part('yasin').find(({ heading }) => heading?.surah === 36)!
    expect(yasin.basmalah).toBe(true)
    expect(yasin.verses!.map(({ ayah }) => ayah)).toEqual(Array.from({ length: 83 }, (_, i) => i + 1))
  })

  it('splits an ayah for its repetition without losing a word', () => {
    const last = part('tahlil').flatMap(({ verses = [] }) => verses).filter(({ ayah }) => ayah === 286)
    expect(last.map(({ text }) => text).join(' ')).toBe(corpus['2:286'])
    expect(last.map(({ ends }) => ends)).toEqual([false, false, true])
    expect(last[1]!.text.normalize()).toBe('وَٱعْفُ عَنَّا وَٱغْفِرْ لَنَا وَٱرْحَمْنَآ'.normalize())
    const from = (surah: number, ayah: number) =>
      part('tahlil').flatMap(({ verses = [] }) => verses).find((v) => v.surah === surah && v.ayah === ayah)!
    expect(from(11, 73).text.normalize()).toMatch(new RegExp(`^${'رَحْمَتُ ٱللَّهِ'.normalize()}`))
    expect(from(33, 33).text.normalize()).toMatch(new RegExp(`^${'إِنَّمَا يُرِيدُ'.normalize()}`))
  })

  it('repeats as often as the booklet says', () => {
    const counts = (id: string) => part(id).flatMap(({ repeat }) => repeat ?? [])
    expect(counts('yasin')).toEqual([11, 21, 21])
    expect(counts('doaYasin')).toEqual([3, 3])
    expect(counts('tahlil')).toEqual([3, 3, 3, 3, 100, 2, 33, 33, 10, 2])
    expect(counts('doaTahlil')).toEqual([3])
  })

  it('holds Arabic only, with no stray spaces', () => {
    for (const { text } of [...RECITATION, ...DOA].flatMap(({ blocks }) => blocks)) {
      if (text === undefined) continue
      // U+0762 is the Jawi ga of the Sultan's prayer.
      expect(text).toMatch(/^[\u0600-\u06ff\u0762\s.:…]+$/)
      expect(text).not.toMatch(/ {2}|^\s|\s$/)
    }
  })

  it('takes what the prayers quote in the corpus\' own spelling from there', () => {
    const quoted = [...part('doaYasin'), ...part('doaTahlil')].filter(({ verses }) => verses)
    expect(quoted.map(({ verses, marks }) => [verses!.map(({ surah, ayah }) => `${surah}:${ayah}`), marks])).toEqual([
      [['37:180', '37:181', '37:182'], 'none'],
      [['89:27', '89:28', '89:29', '89:30'], 'star'],
    ])
  })

  it('joins only what the booklet prints as one paragraph', () => {
    const joined = RECITATION.flatMap(({ blocks }) => blocks.filter((block) => block.joined).map(({ id }) => id.split('.')[0]!))
    expect(joined).toEqual([
      ...['doaYasin-2', 'doaYasin-2', 'doaYasin-2', 'doaYasin-2'],
      ...['tahlil-16', 'tahlil-16', 'doaTahlil-7', 'doaTahlil-7', 'doaTahlil-11'],
    ])
  })
})

// specs/doa/spec.md — the twelve prayers.
describe('selected doa', () => {
  it('has all twelve, each from its basmalah, and no id twice', () => {
    expect(DOA.map(({ id }) => id)).toEqual(DOA_IDS)
    expect(DOA).toHaveLength(12)
    for (const { blocks } of DOA) expect(blocks.map(({ basmalah }) => basmalah ?? false).indexOf(true)).toBe(0)
    const ids = [...RECITATION, ...DOA].flatMap(({ blocks }) => blocks.map(({ id }) => id))
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('has the 102 lines of Kanzul Arasy', () => {
    const lines = DOA[0]!.blocks[0]!.text!.split('\n')
    expect(lines).toHaveLength(102)
    for (const line of lines) expect(line.startsWith('لَآ إِلَٰهَ إِلَّا ٱللَّهُ ')).toBe(true)
  })
})
