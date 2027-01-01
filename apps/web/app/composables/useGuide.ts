// specs/web/spec.md — a module's guide: by itself the first time, then on request.
// What a later version adds to it is shown once, alone.
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHiddenApps } from '~/composables/useHiddenApps'
import {
  GUIDES,
  canShow,
  guideOffer,
  guideTarget,
  parseSeenGuides,
  seenKeys,
  type GuideId,
  type GuideStep,
} from '~/utils/guides'
import { isHiddenPath } from '~/utils/miniApps'

const STORAGE_KEY = 'wsb.guides.v1'
/** Lets the page paint and settle before anything is pointed at. */
const SETTLE_MS = 700
/** Something of the reader's own is open over the page. */
const BUSY = '[aria-haspopup][aria-expanded="true"], [role="dialog"]'

/** Whether a guide is on screen; the install nudge waits for it. */
export const useGuideRunning = () => useState('wsb:guideRunning', () => false)

/** Null when storage is blocked: then nothing could remember a guide was seen. */
function readSeen(): string[] | null {
  try {
    return parseSeenGuides(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

function markSeen(keys: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...(readSeen() ?? []), ...keys])]))
  } catch {
    // It still runs on request.
  }
}

export function useGuide(
  id: GuideId,
  options: {
    /** The page shows what the guide points at; it closes when this stops. */
    ready: () => boolean
    /** False when the reader came for one place on the page, or something else is showing. */
    auto?: () => boolean
    view?: () => string
    show?: (view: string) => void
  },
) {
  const { t } = useI18n()
  const running = useGuideRunning()
  const hidden = useHiddenApps()
  const route = useRoute()
  const router = useRouter()
  /** Asked for on the Help page, and not started yet. */
  let asked = route.query.guide === id
  let mounted = false
  let close: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Those with something on this page to point at. */
  const showable = (steps: readonly GuideStep[]) =>
    steps.filter((step) =>
      canShow(step, options.view?.(), (target) => guideTarget(target) !== undefined),
    )

  async function run(steps: readonly GuideStep[], fresh: boolean) {
    if (running.value || !options.ready()) return
    running.value = true
    try {
      const { runGuide } = await import('~/utils/guideTour')
      if (!mounted || !options.ready()) {
        running.value = false
        return
      }
      asked = false
      const shown = showable(steps)
      if (!fresh) markSeen(seenKeys(id, shown, false))
      close = runGuide({
        steps,
        fresh,
        text: (step: GuideStep) =>
          t(step.to ? `guide.news.${step.id}` : `guide.steps.${id}.${step.id}`),
        open: (to) => void router.push(to),
        labels: {
          next: t('guide.next'),
          back: t('guide.back'),
          done: t('guide.done'),
          skip: t('guide.skip'),
          fresh: t('guide.new'),
          open: t('guide.open'),
        },
        view: options.view,
        show: async (view) => {
          options.show?.(view)
          await nextTick()
        },
        onStep: (step) => {
          if (fresh) markSeen(seenKeys(id, [step], true))
        },
        onEnd: (opened) => {
          // Off to see one of them: the others wait for the next visit.
          if (fresh && !opened) markSeen(seenKeys(id, shown, true))
          running.value = false
          close = undefined
        },
      })
    } catch {
      // Offline before it was ever stored: the page works without it.
      running.value = false
    }
  }

  const start = () => run(GUIDES[id], false)

  /**
   * The address forgets the request first, so a reload does not repeat it. A page
   * that reads its address may load again for that; the guide then waits for it.
   */
  async function replay() {
    if (route.query.guide) {
      const { guide: _, ...query } = route.query
      await router.replace({ query, hash: route.hash })
      await nextTick()
    }
    await start()
  }

  function offer() {
    clearTimeout(timer)
    if (options.ready() && asked) {
      timer = setTimeout(() => void replay(), SETTLE_MS)
      return
    }
    if (!options.ready()) return
    timer = setTimeout(() => {
      const seen = readSeen()
      if (!seen || options.auto?.() === false || document.querySelector(BUSY)) return
      const offered = guideOffer(id, seen)
      const { fresh } = offered
      // News of what is off the menu waits, unseen, until it is back.
      const steps = offered.steps.filter((step) => !step.to || !isHiddenPath(step.to, hidden.value))
      if (showable(steps).length) void run(steps, fresh)
    }, SETTLE_MS)
  }

  onMounted(() => {
    mounted = true
    watch(
      options.ready,
      (ready) => {
        if (ready) offer()
        else {
          clearTimeout(timer)
          close?.()
        }
      },
      { immediate: true },
    )
  })
  onBeforeUnmount(() => {
    mounted = false
    clearTimeout(timer)
    close?.()
  })

  return { start }
}
