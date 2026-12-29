import { describe, expect, it } from 'vitest'
import ar from '../../i18n/locales/ar.json'
import en from '../../i18n/locales/en.json'
import ms from '../../i18n/locales/ms.json'
import msArab from '../../i18n/locales/ms-Arab.json'
import { ICONS } from './icons'
import { GUIDES, GUIDE_PAGES, hasStepAfter, parseSeenGuides } from './guides'

// specs/web/spec.md — guides.
describe('guides', () => {
  it.each(Object.entries({ en, ms, ar, 'ms-Arab': msArab }))(
    'has a sentence for every step in %s, and no other',
    (_, messages) => {
      const steps = Object.fromEntries(
        Object.entries(GUIDES).map(([id, list]) => [id, list.map((step) => step.id).sort()]),
      )
      const texts = Object.fromEntries(
        Object.entries(messages.guide.steps).map(([id, list]) => [id, Object.keys(list).sort()]),
      )
      expect(texts).toEqual(steps)
    },
  )

  it.each(Object.entries({ en, ms, ar, 'ms-Arab': msArab }))(
    'lists every guide on the Help page in %s',
    (_, messages) => {
      const read = (key: string) =>
        key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown>)?.[part], messages)
      for (const [id, page] of Object.entries(GUIDE_PAGES)) {
        expect(read(page.name), page.name).toEqual(expect.any(String))
        expect(read(`help.about.${id}`), id).toEqual(expect.any(String))
        expect(ICONS).toContain(page.icon)
      }
      expect(Object.keys(messages.help.about).sort()).toEqual(Object.keys(GUIDES).sort())
    },
  )

  it('ends on the last step that can be shown', () => {
    const none = () => false
    // The dates guide ends on the filter when no date waits for the moon.
    expect(hasStepAfter(GUIDES.dates, 0, undefined, none)).toBe(false)
    expect(hasStepAfter(GUIDES.dates, 0, undefined, () => true)).toBe(true)
    // Another tab has to be opened to know; a step without a target always shows.
    expect(hasStepAfter(GUIDES.fasts.slice(0, 2), 0, 'plan', none)).toBe(true)
    expect(hasStepAfter(GUIDES.fasts, 2, 'plan', none)).toBe(true)
    expect(hasStepAfter(GUIDES.fasts, 4, 'plan', () => true)).toBe(false)
  })

  it('reads what was seen, and nothing from a broken value', () => {
    expect(parseSeenGuides('["home","gone",3]')).toEqual(['home'])
    expect(parseSeenGuides(null)).toEqual([])
    expect(parseSeenGuides('{')).toEqual([])
    expect(parseSeenGuides('{"home":true}')).toEqual([])
  })
})
