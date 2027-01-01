import { describe, expect, it } from 'vitest'
import ar from '../../i18n/locales/ar.json'
import en from '../../i18n/locales/en.json'
import ms from '../../i18n/locales/ms.json'
import msArab from '../../i18n/locales/ms-Arab.json'
import { ICONS } from './icons'
import {
  GUIDES,
  GUIDE_PAGES,
  NEWS,
  guideOffer,
  hasStepAfter,
  parseSeenGuides,
  seenKeys,
} from './guides'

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
      expect(Object.keys(messages.guide.news).sort()).toEqual(NEWS.map(({ id }) => id).sort())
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

  it('keeps the news on Home short, and every page it opens has a guide', () => {
    expect(NEWS.length).toBeLessThanOrEqual(3)
    const paths = Object.values(GUIDE_PAGES).map(({ path }) => path)
    for (const { to } of NEWS) expect(paths).toContain(to)
  })

  it('shows a first visit the whole guide, and no news after it', () => {
    expect(guideOffer('home', [])).toEqual({ steps: GUIDES.home, fresh: false })
    const seen = seenKeys('home', GUIDES.home, false)
    expect(guideOffer('home', seen).steps).toEqual([])
  })

  it('shows who saw the guide before only what is new, once', () => {
    const home = guideOffer('home', ['home'])
    expect(home).toEqual({ steps: NEWS, fresh: true })
    expect(guideOffer('home', ['home', ...seenKeys('home', home.steps, true)]).steps).toEqual([])
    // A feature already seen in its own place is no news; the others still are.
    const left = (...seen: string[]) => guideOffer('home', ['home', ...seen]).steps.map(({ id }) => id)
    expect(left()).toEqual(['sync', 'mosques', 'recitation'])
    expect(left('mosques')).toEqual(['sync', 'recitation'])
    expect(left('news.mosques')).toEqual(['sync', 'recitation'])
    expect(left('data.sync', 'mosques', 'recitation')).toEqual([])

    const data = guideOffer('data', ['data'])
    expect(data.steps.map(({ id }) => id)).toEqual(['sync'])
    expect(guideOffer('data', ['data', ...seenKeys('data', data.steps, true)]).steps).toEqual([])
    expect(guideOffer('table', ['table']).steps).toEqual([])
  })

  it('keeps a new step that was not on screen for later', () => {
    const seen = seenKeys('data', GUIDES.data.slice(0, 2), false)
    expect(seen).toEqual(['data'])
    expect(guideOffer('data', seen).steps.map(({ id }) => id)).toEqual(['sync'])
  })

  it('reads what was seen, and nothing from a broken value', () => {
    expect(parseSeenGuides('["home","gone",3]')).toEqual(['home'])
    expect(parseSeenGuides('["data","data.sync","news.sync","news.gone"]')).toEqual([
      'data',
      'data.sync',
      'news.sync',
    ])
    expect(parseSeenGuides(null)).toEqual([])
    expect(parseSeenGuides('{')).toEqual([])
    expect(parseSeenGuides('{"home":true}')).toEqual([])
  })
})
