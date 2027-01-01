import { describe, expect, it } from 'vitest'
import { MINI_APP_IDS, fetchHiddenApps, isMiniAppId, toHiddenApps } from './menu.js'

// specs/web/spec.md — Admin menu.
describe('hidden mini apps', () => {
  it('knows the eleven mini apps and nothing else', () => {
    expect(MINI_APP_IDS).toHaveLength(11)
    for (const id of ['home', 'settings', '', null, 1]) expect(isMiniAppId(id)).toBe(false)
  })
  it('hides nothing for what it cannot read', () => {
    expect(toHiddenApps([{ id: 'doa' }, { id: 'help' }, null, 'tasbih', { id: 'ayat' }])).toEqual(['doa', 'ayat'])
    for (const broken of [null, {}, 'x']) expect(toHiddenApps(broken)).toEqual([])
  })
  it('fails when the database does, so the last list stays', async () => {
    await expect(
      fetchHiddenApps({ url: '', anonKey: '' }, async () => new Response('', { status: 500 })),
    ).rejects.toThrow()
  })
})
