import { describe, expect, it } from 'vitest'
import { fetchAnnouncements, toAnnouncement } from './useNotifications'

// specs/notifications/spec.md — the row -> announcement mapping the page uses.

const row = {
  id: 'a1',
  published_at: '2026-11-01T00:00:00.000Z',
  expires_at: null,
  link: '/changelog',
  messages: {
    ms: { title: 'Tajuk', body: 'Badan' },
    en: { title: 'Title', body: 'Body' },
    fr: { title: 'Titre', body: 'Corps' },
  },
}

describe('toAnnouncement', () => {
  it('keeps known locales and drops the rest', () => {
    expect(toAnnouncement(row)?.messages).toEqual({
      ms: { title: 'Tajuk', body: 'Badan' },
      en: { title: 'Title', body: 'Body' },
    })
  })

  it('drops rows without Malay text', () => {
    expect(toAnnouncement({ ...row, messages: { en: { title: 'T', body: 'B' } } })).toBeNull()
  })

  it('drops rows with a malformed message', () => {
    expect(
      toAnnouncement({ ...row, messages: { ms: { title: 'only' } } }),
    ).toBeNull()
  })

  it('treats a missing link as empty', () => {
    expect(toAnnouncement({ ...row, link: null })?.link).toBe('')
  })
})

describe('fetchAnnouncements', () => {
  const source = { url: 'https://x.supabase.co', anonKey: 'anon' }
  const respond = (body: unknown, ok = true) =>
    (async () => ({ ok, json: async () => body })) as unknown as typeof fetch

  it('reads the public table over plain fetch and maps the rows', async () => {
    let seen: { url: string; headers: Record<string, string> } | null = null
    const spy = (async (url: string, init: { headers: Record<string, string> }) => {
      seen = { url, headers: init.headers }
      return { ok: true, json: async () => [row] }
    }) as unknown as typeof fetch
    const list = await fetchAnnouncements(source, spy)
    expect(list.map((item) => item.id)).toEqual(['a1'])
    expect(seen!.url).toContain('https://x.supabase.co/rest/v1/announcements?')
    expect(seen!.headers.apikey).toBe('anon')
  })

  it('yields nothing without a source, on an error status, or offline', async () => {
    expect(await fetchAnnouncements(null, respond([row]))).toEqual([])
    expect(await fetchAnnouncements(source, respond([row], false))).toEqual([])
    expect(await fetchAnnouncements(source, respond({ not: 'a list' }))).toEqual([])
    const offline = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect(await fetchAnnouncements(source, offline)).toEqual([])
  })
})
