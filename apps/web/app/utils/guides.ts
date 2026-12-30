// specs/web/spec.md — the guides: a few short steps for each module, as data.
export interface GuideStep {
  /** Its sentence is `guide.<module>.<id>` in the catalogues. */
  id: string
  /** The `data-guide` it points at; none stands in the middle of the screen. */
  target?: string
  /** The page's tab that holds the target. */
  view?: string
}

export const GUIDES = {
  home: [
    { id: 'slides', target: 'home-slides' },
    { id: 'pages', target: 'home-pages' },
    { id: 'menu', target: 'home-menu' },
  ],
  fasts: [
    { id: 'balance', target: 'fasts-balance' },
    { id: 'missed', target: 'fasts-missed', view: 'missed' },
    { id: 'plan', target: 'fasts-plan', view: 'plan' },
    { id: 'times', target: 'fasts-times', view: 'plan' },
    { id: 'home' },
  ],
  table: [
    { id: 'views', target: 'prayer-views' },
    { id: 'month', target: 'prayer-month' },
  ],
  graph: [
    { id: 'prayers', target: 'graph-prayers' },
    { id: 'range', target: 'graph-range' },
  ],
  dates: [
    { id: 'filter', target: 'dates-filter' },
    { id: 'moon', target: 'dates-moon' },
  ],
  tasbih: [
    { id: 'count', target: 'tasbih-count' },
    { id: 'zikir', target: 'tasbih-zikir' },
    { id: 'reset', target: 'tasbih-reset' },
    { id: 'step', target: 'tasbih-step' },
  ],
  zikir: [
    { id: 'use', target: 'zikir-use' },
    { id: 'edit', target: 'zikir-edit' },
    { id: 'add', target: 'zikir-add' },
  ],
  quran: [
    { id: 'scope', target: 'quran-scope' },
    { id: 'start', target: 'quran-start' },
  ],
  data: [
    { id: 'kept', target: 'data-kept' },
    { id: 'backup', target: 'data-backup' },
    { id: 'sync', target: 'data-sync' },
  ],
} as const satisfies Record<string, readonly GuideStep[]>

export type GuideId = keyof typeof GUIDES

/** Where each guide runs, for the Help page; `name` is a key in the catalogues. */
export const GUIDE_PAGES: Record<GuideId, { path: string; icon: string; name: string }> = {
  home: { path: '/', icon: 'lucide:house', name: 'action.home' },
  fasts: { path: '/missed-fasts', icon: 'lucide:calendar-check', name: 'fasting.title' },
  table: { path: '/prayer-times', icon: 'lucide:clock', name: 'prayerTimes.title' },
  graph: {
    path: '/prayer-times/graph',
    icon: 'lucide:chart-line',
    name: 'prayerTimes.graphTitle',
  },
  dates: { path: '/important-dates', icon: 'lucide:calendar-days', name: 'dates.title' },
  tasbih: { path: '/tasbih', icon: 'lucide:circle-dot-dashed', name: 'tasbih.title' },
  zikir: { path: '/my-zikir', icon: 'lucide:pencil', name: 'zikir.title' },
  quran: { path: '/quran-verse-challenge', icon: 'lucide:book-open', name: 'ayat.title' },
  data: { path: '/your-data', icon: 'lucide:save', name: 'data.title' },
}

/**
 * Whether a step can still come after `index`. A step on another tab counts:
 * it can only be looked for once that tab is open.
 */
export function hasStepAfter(
  steps: readonly GuideStep[],
  index: number,
  view: string | undefined,
  onScreen: (target: string) => boolean,
): boolean {
  return steps
    .slice(index + 1)
    .some(
      (step) =>
        !step.target ||
        (step.view !== undefined && step.view !== view) ||
        onScreen(step.target),
    )
}

/** The guides already seen on this device; anything unreadable is none. */
export function parseSeenGuides(raw: string | null): GuideId[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(value)
      ? value.filter((id): id is GuideId => typeof id === 'string' && id in GUIDES)
      : []
  } catch {
    return []
  }
}
