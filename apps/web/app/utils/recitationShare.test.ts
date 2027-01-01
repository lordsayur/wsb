import { describe, expect, it } from 'vitest'
import { codeIn, sharedLink } from './recitationShare'

// specs/recitations/spec.md — Sharing.
describe('a shared link', () => {
  it('keeps the recitation after the #, where no server sees it', () => {
    const link = sharedLink('https://wsb.example', 'q1YqU-_7')
    expect(new URL(link).pathname).toBe('/recitations/shared')
    expect(new URL(link).search).toBe('')
    expect(codeIn(link)).toBe('q1YqU-_7')
    expect(codeIn(`Wirid\n${link}\n`)).toBe('q1YqU-_7')
  })
  it('is not found in anything else', () => {
    for (const text of ['', 'https://wsb.example/recitations/shared', '{"kind":"wsb-backup"}']) expect(codeIn(text)).toBeNull()
  })
})
