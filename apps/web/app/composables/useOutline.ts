// specs/recitations/spec.md (Headings) — the headings of a text as an outline: which one is
// being read, and going to another.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { RecitationBlock } from '@wsb/core'
import type { useReader } from '~/composables/useReader'

export function useOutline(
  reader: Pick<ReturnType<typeof useReader>, 'scroller' | 'sectionNow' | 'scrollTo'>,
  blocks: () => readonly RecitationBlock[] | null | undefined,
) {
  const items = computed(() =>
    (blocks() ?? []).flatMap(({ id, section, text = '' }) => (section ? [{ id, label: text }] : [])),
  )
  const current = ref('')
  let headings: HTMLElement[] = []
  const mark = () => (current.value = headings[reader.sectionNow(headings)]?.dataset.section ?? '')

  let box: HTMLElement | null = null
  let frame = 0
  let jumped = false
  function onScroll() {
    if (!headings.length || frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      // One near the end may not reach the top, yet it is the one that was asked for.
      if (jumped) jumped = false
      else mark()
    })
  }
  function jump(id: string) {
    const heading = headings.find(({ dataset }) => dataset.section === id)
    if (!heading) return
    const before = box?.scrollTop
    reader.scrollTo(heading, 16)
    jumped = box?.scrollTop !== before
    current.value = id
    heading.focus({ preventScroll: true })
  }

  function find() {
    headings = [...(box?.querySelectorAll<HTMLElement>('[data-section]') ?? [])]
    mark()
  }
  onMounted(() => {
    box = reader.scroller()
    box?.addEventListener('scroll', onScroll, { passive: true })
    find()
  })
  watch(items, find, { flush: 'post' })
  onBeforeUnmount(() => {
    box?.removeEventListener('scroll', onScroll)
    cancelAnimationFrame(frame)
  })
  return { items, current, jump }
}
