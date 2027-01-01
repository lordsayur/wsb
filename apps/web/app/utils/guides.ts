// specs/web/spec.md — the guides: a few short steps for each module, as data.
export interface GuideStep {
  /** Its sentence is `guide.<module>.<id>` in the catalogues. */
  id: string
  /** The `data-guide` it points at; none stands in the middle of the screen. */
  target?: string
  /** The page's tab that holds the target. */
  view?: string
  /** Newer than its guide: who saw the guide before is shown this step alone, once. */
  added?: true
  /** News on Home: the page it opens. Its sentence is `guide.news.<id>`. */
  to?: string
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
  mosques: [
    { id: 'near', target: 'mosques-near' },
    { id: 'find', target: 'mosques-find' },
  ],
  moon: [
    { id: 'month', target: 'moon-month' },
    { id: 'time', target: 'moon-time' },
    { id: 'sites', target: 'moon-sites' },
  ],
  eclipse: [
    { id: 'pick', target: 'eclipse-pick' },
    { id: 'scene', target: 'eclipse-scene' },
    { id: 'time', target: 'eclipse-time' },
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
  recitation: [
    { id: 'outline', target: 'recitation-outline' },
    { id: 'size', target: 'recitation-size' },
    { id: 'count', target: 'recitation-count' },
  ],
  quran: [
    { id: 'scope', target: 'quran-scope' },
    { id: 'start', target: 'quran-start' },
  ],
  data: [
    { id: 'kept', target: 'data-kept' },
    { id: 'backup', target: 'data-backup' },
    { id: 'sync', target: 'data-sync', added: true },
  ],
} as const satisfies Record<string, readonly GuideStep[]>

export type GuideId = keyof typeof GUIDES

/** specs/release/spec.md — new features told on Home, in this order, three at most. */
export const NEWS: readonly (GuideStep & {
  to: string
  /** The guide or new step that shows the feature; who saw that needs no news of it. */
  shownBy?: string
})[] = [
  { id: 'recitation', target: 'home-menu', to: '/yasin-tahlil', shownBy: 'recitation' },
  { id: 'moon', target: 'home-menu', to: '/moon-sighting', shownBy: 'moon' },
  { id: 'eclipse', target: 'home-menu', to: '/eclipses', shownBy: 'eclipse' },
]

/** What the device keeps once a new step or a piece of news was shown. */
export const stepKey = (id: GuideId, step: GuideStep) =>
  step.to ? `news.${step.id}` : `${id}.${step.id}`

/** What a guide offers by itself: all of it once, later only what is new. */
export function guideOffer(
  id: GuideId,
  seen: readonly string[],
): { steps: readonly GuideStep[]; fresh: boolean } {
  const steps: readonly GuideStep[] = GUIDES[id]
  if (!seen.includes(id)) return { steps, fresh: false }
  const news =
    id === 'home' ? NEWS.filter(({ shownBy }) => !shownBy || !seen.includes(shownBy)) : []
  return {
    steps: [...steps.filter((step) => step.added), ...news].filter(
      (step) => !seen.includes(stepKey(id, step)),
    ),
    fresh: true,
  }
}

/** What to keep as seen for these steps; `steps` are those that can be shown. */
export function seenKeys(id: GuideId, steps: readonly GuideStep[], fresh: boolean): string[] {
  const keys = steps.filter((step) => step.added || step.to).map((step) => stepKey(id, step))
  if (fresh) return keys
  // A first visit has no old version to compare with: nothing is news.
  return [id, ...keys, ...(id === 'home' ? NEWS.map((step) => stepKey(id, step)) : [])]
}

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
  mosques: { path: '/mosques', icon: 'lucide:map-pin', name: 'mosques.title' },
  moon: { path: '/moon-sighting', icon: 'lucide:moon', name: 'moon.title' },
  eclipse: { path: '/eclipses', icon: 'lucide:eclipse', name: 'eclipse.title' },
  tasbih: { path: '/tasbih', icon: 'lucide:circle-dot-dashed', name: 'tasbih.title' },
  zikir: { path: '/my-zikir', icon: 'lucide:pencil', name: 'zikir.title' },
  recitation: { path: '/yasin-tahlil', icon: 'lucide:scroll-text', name: 'recitation.title' },
  quran: { path: '/quran-verse-challenge', icon: 'lucide:book-open', name: 'ayat.title' },
  data: { path: '/your-data', icon: 'lucide:save', name: 'data.title' },
}

/** The visible element of a step: closed `<details>` and other tabs hide theirs. */
export function guideTarget(target: string): Element | undefined {
  return [...document.querySelectorAll(`[data-guide="${target}"]`)].find(
    (element) => element.checkVisibility?.() ?? element.getClientRects().length > 0,
  )
}

/** A step on another tab counts: it can only be looked for once that tab is open. */
export function canShow(
  step: GuideStep,
  view: string | undefined,
  onScreen: (target: string) => boolean,
): boolean {
  return (
    !step.target || (step.view !== undefined && step.view !== view) || onScreen(step.target)
  )
}

/** Whether a step can still come after `index`. */
export function hasStepAfter(
  steps: readonly GuideStep[],
  index: number,
  view: string | undefined,
  onScreen: (target: string) => boolean,
): boolean {
  return steps.slice(index + 1).some((step) => canShow(step, view, onScreen))
}

const KNOWN = new Set<string>(
  (Object.keys(GUIDES) as GuideId[]).flatMap((id) => seenKeys(id, GUIDES[id], false)),
)

/** The guides and new steps already seen here; anything unreadable is none. */
export function parseSeenGuides(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(value)
      ? value.filter((key): key is string => KNOWN.has(key))
      : []
  } catch {
    return []
  }
}
