import { describe, expect, it } from 'vitest'
import { liveValues, mergeEntries, stampEntries } from '@wsb/core'
import { RECITATION_TEXTS } from './index.js'
import { newRecitationId, packRecitation, recitationData, sameRecitation, unpackRecitation, type OwnRecitation } from './own.js'
import type { TextContent } from './text.js'

// specs/recitations/spec.md — keeping one's own, and sharing it.
const content: TextContent = {
  title: { ms: 'Wirid pagi' },
  hidden: false,
  blocks: [
    { id: 'h', text: 'Pagi', section: true },
    { id: 'a', title: 'Pembuka', passage: { surah: 1, from: 1, to: 7 }, titled: true },
    { id: 'b', text: 'سُبْحَانَ ٱللَّهِ\nMaha Suci Allah', repeats: [{ from: 1, to: 2, repeat: 33 }] },
  ],
}
const NOW = 1_798_761_600_000

describe('own recitations as personal data', () => {
  const first: OwnRecitation = { id: newRecitationId(NOW), content }
  const second: OwnRecitation = { id: newRecitationId(NOW + 1), content }
  it('come back unchanged, newest first', () => {
    const kept = JSON.parse(JSON.stringify(recitationData.toValues([first, second])))
    expect(recitationData.fromValues(kept)).toEqual([second, first])
  })
  it('made on two devices are both there after merging', () => {
    const entries = (all: OwnRecitation[]) => stampEntries({}, recitationData.toValues(all), NOW)
    const merged = mergeEntries(entries([first]), entries([second]))
    expect(recitationData.fromValues(liveValues(merged))).toEqual([second, first])
  })
  it('drop what cannot be read, and nothing of the booklet can hide among them', () => {
    const good = recitationData.toValues([first])
    expect(recitationData.fromValues({ ...good, x: null, yasin: good[first.id], 'A B': good[first.id], y: { blocks: [] } })).toEqual([first])
  })
})

describe('a recitation in a link', () => {
  it('arrives whole, with its own block ids', async () => {
    const code = await packRecitation(content)
    expect(code).toMatch(/^[\w-]+$/)
    const back = (await unpackRecitation(code, NOW))!
    expect(sameRecitation(back, content)).toBe(true)
    expect(back.blocks.map(({ id }) => id)).not.toContain('a')
    expect(new Set(back.blocks.map(({ id }) => id)).size).toBe(3)
  })
  it('stays short for ayahs, and takes the whole of Yasin', async () => {
    expect((await packRecitation({ ...content, blocks: content.blocks.slice(0, 1) })).length).toBeLessThan(160)
    const yasin: TextContent = { title: { ms: 'Yasin' }, hidden: false, blocks: RECITATION_TEXTS[0]!.blocks }
    expect(sameRecitation((await unpackRecitation(await packRecitation(yasin), NOW))!, yasin)).toBe(true)
  })
  it('is refused when cut short, changed or something else', async () => {
    const code = await packRecitation(content)
    for (const bad of ['', 'x', code.slice(0, -12), `${code}!`, btoa('[1,"x",[]]')]) expect(await unpackRecitation(bad, NOW), bad).toBeNull()
  })
  it('does not unfold without end', async () => {
    const stream = new Blob(['a'.repeat(5_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
    const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_')
    expect(await unpackRecitation(code, NOW)).toBeNull()
  })
})
