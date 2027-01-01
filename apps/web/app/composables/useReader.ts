// specs/yasin-tahlil/spec.md — what every long Arabic text shares: counting where it is
// read, the size of the text, the paper, and where on the page the reader is.
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import { repeatDone, stepRepeat, type RecitationBlock } from '@wsb/core'
import { usePageColour } from '~/composables/usePageColour'
import { DECREMENT_VIBRATION, INCREMENT_VIBRATION, MILESTONE_VIBRATION, RESET_VIBRATION, vibrate } from '~/utils/haptics'
import {
  LOOK_COOKIE,
  NO_RECITATION,
  clampSize,
  parseLook,
  readRecitation,
  writeRecitation,
  type ReadingLook,
  type RecitationProgress,
} from '~/utils/recitationProgress'

/** Just under the header: where reading starts. */
const LINE = 24

export function useReader() {
  const home = usePageColour()
  const cookie = useCookie<unknown>(LOOK_COOKIE, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const look = computed(() => {
    const kept = parseLook(cookie.value)
    return { ...kept, paper: kept.paper ?? ('home' as const), home: home.value }
  })
  function setLook(change: Partial<ReadingLook>) {
    cookie.value = { ...parseLook(cookie.value), ...change }
  }

  const progress = shallowRef<RecitationProgress>(NO_RECITATION)
  const saveFailed = ref(false)
  function update(change: Partial<RecitationProgress>) {
    progress.value = { ...progress.value, ...change }
    saveFailed.value = !writeRecitation(progress.value)
  }

  function setCount(id: string, count: number) {
    update({ counts: { ...progress.value.counts, [id]: count } })
  }
  function step({ id, repeat = 0 }: RecitationBlock, by: 1 | -1) {
    const count = stepRepeat(repeat, progress.value.counts[id] ?? 0, by)
    setCount(id, count)
    if (by < 0) vibrate(DECREMENT_VIBRATION)
    else vibrate(repeatDone(repeat, count) ? MILESTONE_VIBRATION : INCREMENT_VIBRATION)
  }
  function reset({ id }: RecitationBlock) {
    setCount(id, 0)
    vibrate(RESET_VIBRATION)
  }

  /** The blocks of this page that have a count; the other texts keep theirs. */
  const counted = (blocks: readonly RecitationBlock[]) => blocks.some(({ id }) => progress.value.counts[id])
  function clear(blocks: readonly RecitationBlock[]) {
    const ids = new Set(blocks.map(({ id }) => id))
    update({ counts: Object.fromEntries(Object.entries(progress.value.counts).filter(([id]) => !ids.has(id))) })
    vibrate(RESET_VIBRATION)
  }

  /** The page itself, which is what scrolls. */
  const page = ref<{ $el: HTMLElement } | null>(null)
  let places: HTMLElement[] = []
  const scroller = () => page.value?.$el ?? null
  const header = () => scroller()?.querySelector<HTMLElement>('.page-header')
  const readingLine = () => header()?.getBoundingClientRect().bottom ?? 0

  /** The last place whose first line is at the reading line or above it. */
  function placeNow(): HTMLElement | undefined {
    const line = readingLine() + LINE
    let low = 0
    let high = places.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (places[middle]!.getBoundingClientRect().top <= line) low = middle + 1
      else high = middle
    }
    return places[low - 1]
  }

  function scrollTo(element: Element, margin: number) {
    const box = scroller()
    if (box) box.scrollTop += element.getBoundingClientRect().top - readingLine() - margin
  }

  /** Which of these headings the reader is under, by its index; -1 before the first. */
  function sectionNow(headings: readonly HTMLElement[]): number {
    const box = scroller()
    // The last ones may be too short to ever reach the top.
    if (box && box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) return headings.length - 1
    const line = readingLine() + LINE
    return headings.filter((heading) => heading.getBoundingClientRect().top <= line).length - 1
  }

  /** The line being read stays where it is while everything above it grows. */
  async function resize(to: number) {
    const box = scroller()
    const place = box && box.scrollTop > 0 ? placeNow() : undefined
    const before = place?.getBoundingClientRect()
    const line = readingLine()
    setLook({ size: clampSize(to) })
    await nextTick()
    if (!box || !place || !before) return
    const after = place.getBoundingClientRect()
    // Inside a long text the same share of it stays above the line.
    const read = before.height > 0 ? Math.max(0, line - before.top) / before.height : 0
    const target = before.top >= line ? before.top : line - read * after.height
    box.scrollTop += after.top - target
  }

  /** Again whenever the text itself has changed. */
  function findPlaces() {
    places = [...(scroller()?.querySelectorAll<HTMLElement>('[data-place]') ?? [])]
  }
  onMounted(() => {
    progress.value = readRecitation()
    findPlaces()
  })

  return {
    progress,
    saveFailed,
    update,
    step,
    reset,
    counted,
    clear,
    resize,
    look,
    setLook,
    page,
    scroller,
    places: () => places,
    findPlaces,
    /** Once the text has moved, it must not change under the reader. */
    begun: () => (scroller()?.scrollTop ?? 0) > 0,
    placeNow,
    sectionNow,
    scrollTo,
  }
}
