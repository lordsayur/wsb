import { describe, expect, it } from 'vitest'
import { MINI_APP_IDS } from '@wsb/data/menu'
import { GUIDE_PAGES } from './guides'
import { MINI_APPS, isHiddenPath, shownApps } from './miniApps'

// specs/web/spec.md — Admin menu.
describe('mini apps', () => {
  it('has every one an admin may hide, once', () => {
    expect(MINI_APPS.map(({ id }) => id)).toEqual(MINI_APP_IDS)
  })
  it('leaves out what is hidden, and shows all without a list', () => {
    expect(shownApps([])).toEqual(MINI_APPS)
    expect(shownApps(['doa', 'mosques']).map(({ id }) => id)).not.toContain('doa')
    expect(shownApps(MINI_APP_IDS)).toEqual([])
  })
  it('takes the pages of a mini app along, and no others', () => {
    for (const path of ['/prayer-times', '/prayer-times/graph']) expect(isHiddenPath(path, ['prayerTimes'])).toBe(true)
    expect(isHiddenPath('/my-zikir', ['tasbih'])).toBe(true)
    expect(isHiddenPath('/doa', ['tasbih'])).toBe(false)
    const left = Object.values(GUIDE_PAGES).filter(({ path }) => !isHiddenPath(path, MINI_APP_IDS))
    expect(left.map(({ path }) => path)).toEqual(['/', '/your-data'])
  })
})
