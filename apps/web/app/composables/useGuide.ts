// specs/web/spec.md — a module's guide: by itself the first time, then on request.
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { GUIDES, parseSeenGuides, type GuideId, type GuideStep } from '~/utils/guides'

const STORAGE_KEY = 'wsb.guides.v1'
/** Lets the page paint and settle before anything is pointed at. */
const SETTLE_MS = 700
/** Something of the reader's own is open over the page. */
const BUSY = '[aria-haspopup][aria-expanded="true"], [role="dialog"]'

/** Whether a guide is on screen; the install nudge waits for it. */
export const useGuideRunning = () => useState('wsb:guideRunning', () => false)

/** Null when storage is blocked: then nothing could remember a guide was seen. */
function readSeen(): GuideId[] | null {
  try {
    return parseSeenGuides(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

function markSeen(id: GuideId) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...(readSeen() ?? []), id])]))
  } catch {
    // It still runs on request.
  }
}

export function useGuide(
  id: GuideId,
  options: {
    /** The page shows what the guide points at; it closes when this stops. */
    ready: () => boolean
    /** False when the reader came for one place on the page. */
    auto?: () => boolean
    view?: () => string
    show?: (view: string) => void
  },
) {
  const { t } = useI18n()
  const running = useGuideRunning()
  const route = useRoute()
  const router = useRouter()
  /** Asked for on the Help page, and not started yet. */
  let asked = route.query.guide === id
  let mounted = false
  let close: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  async function start() {
    if (running.value || !options.ready()) return
    running.value = true
    try {
      const { runGuide } = await import('~/utils/guideTour')
      if (!mounted || !options.ready()) {
        running.value = false
        return
      }
      asked = false
      markSeen(id)
      close = runGuide({
        steps: GUIDES[id],
        text: (step: GuideStep) => t(`guide.steps.${id}.${step.id}`),
        labels: {
          next: t('guide.next'),
          back: t('guide.back'),
          done: t('guide.done'),
          skip: t('guide.skip'),
        },
        view: options.view,
        show: async (view) => {
          options.show?.(view)
          await nextTick()
        },
        onEnd: () => {
          running.value = false
          close = undefined
        },
      })
    } catch {
      // Offline before it was ever stored: the page works without it.
      running.value = false
    }
  }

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
    if (!options.ready() || options.auto?.() === false) return
    if (readSeen()?.includes(id) !== false) return
    timer = setTimeout(() => {
      if (!document.querySelector(BUSY)) void start()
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
