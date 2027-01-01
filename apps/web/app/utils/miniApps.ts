// specs/web/spec.md — the mini apps, in the order of both menus and of the admin's switches.
import type { MiniAppId } from '@wsb/data/menu'

export interface MiniApp {
  id: MiniAppId
  path: string
  icon: string
  /** A key in the catalogues. */
  name: string
  /** Notifications stand between the two in the menu. */
  group: 'times' | 'worship'
  /** Another page that belongs to it. */
  also?: string
}

export const MINI_APPS: readonly MiniApp[] = [
  { id: 'prayerTimes', path: '/prayer-times', icon: 'lucide:chart-line', name: 'action.prayerTimes', group: 'times' },
  { id: 'importantDates', path: '/important-dates', icon: 'lucide:calendar-days', name: 'action.importantDates', group: 'times' },
  { id: 'missedFasts', path: '/missed-fasts', icon: 'lucide:calendar-check', name: 'action.missedFasts', group: 'times' },
  { id: 'mosques', path: '/mosques', icon: 'lucide:map-pin', name: 'mosques.title', group: 'times' },
  { id: 'moonSighting', path: '/moon-sighting', icon: 'lucide:moon', name: 'moon.title', group: 'times' },
  { id: 'eclipses', path: '/eclipses', icon: 'lucide:eclipse', name: 'eclipse.title', group: 'times' },
  { id: 'tasbih', path: '/tasbih', icon: 'lucide:circle-dot-dashed', name: 'action.tasbih', group: 'worship', also: '/my-zikir' },
  { id: 'recitation', path: '/yasin-tahlil', icon: 'lucide:scroll-text', name: 'action.recitation', group: 'worship' },
  { id: 'doa', path: '/doa', icon: 'lucide:book-heart', name: 'doa.title', group: 'worship' },
  { id: 'recitations', path: '/recitations', icon: 'lucide:notebook-text', name: 'recitations.title', group: 'worship' },
  { id: 'ayat', path: '/quran-verse-challenge', icon: 'lucide:book-open', name: 'action.ayat', group: 'worship' },
]

export const shownApps = (hidden: readonly MiniAppId[]) =>
  MINI_APPS.filter(({ id }) => !hidden.includes(id))

/** Whether a page belongs to a mini app that is off the menu. */
export const isHiddenPath = (path: string, hidden: readonly MiniAppId[]) =>
  MINI_APPS.some(
    (app) =>
      hidden.includes(app.id) &&
      (path === app.path || path === app.also || path.startsWith(`${app.path}/`)),
  )
