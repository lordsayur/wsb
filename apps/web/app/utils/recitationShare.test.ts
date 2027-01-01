import { describe, expect, it } from 'vitest'
import { codeIn, messageFor, sharedLink } from './recitationShare'

// specs/recitations/spec.md — Sharing.
describe('a shared link', () => {
  it('keeps the recitation after the #, where no server sees it', () => {
    const link = sharedLink('https://wsb.example', 'q1YqU-_7')
    expect(new URL(link).pathname).toBe('/recitations/shared')
    expect(new URL(link).search).toBe('')
    expect(codeIn(link)).toBe('q1YqU-_7')
    expect(codeIn(messageFor('Wirid #1', link, 'Paste it.'))).toBe('q1YqU-_7')
  })
  it('is enough by its code alone', () => {
    const code = 'lVZNbxNBDP0ro7lFCoikDZVyq4SQEIID5YIQh0EEslLKR7JRKVUlWrJpSOnMZk9cAUHa0F'
    expect(codeIn(` ${code}\n`)).toBe(code)
  })
  it('is not found in anything else', () => {
    for (const text of ['', 'Wirid #1', 'salam',  'https://wsb.example/recitations/shared', '{"kind":"wsb-backup"}']) expect(codeIn(text)).toBeNull()
  })
})
