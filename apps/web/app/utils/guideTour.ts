// specs/web/spec.md — runs one guide with driver.js. Imported only when a guide
// starts, so the library stays out of every page load.
import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import '~/assets/css/guide.css'
import { guideTarget as find, hasStepAfter, type GuideStep } from './guides'

export interface GuideOptions {
  steps: readonly GuideStep[]
  text: (step: GuideStep) => string
  labels: { next: string; back: string; done: string; skip: string; fresh: string; open: string }
  /** Only what is new, and labelled so. */
  fresh?: boolean
  /** Opens the page a piece of news is about. */
  open: (to: string) => void
  /** The tab on show, and how to change it. */
  view?: () => string
  show?: (view: string) => void | Promise<void>
  onStep?: (step: GuideStep) => void
  /** `opened`: it ended because the reader went to see a piece of news. */
  onEnd: (opened: boolean) => void
}

/** Starts it and returns how to close it early. */
export function runGuide(options: GuideOptions): () => void {
  const { steps, labels } = options
  const before = options.view?.()
  const opener = document.activeElement
  const rtl = document.documentElement.dir === 'rtl'
  const events = new AbortController()
  let at = -1
  let ended = false
  let opened = false
  let moving = false

  const onScreen = (target: string) => find(target) !== undefined
  const hasNext = () => hasStepAfter(steps, at, options.view?.(), onScreen)

  /** To the nearest step that way whose target is on screen. */
  async function move(delta: 1 | -1) {
    if (moving || ended) return
    moving = true
    const from = options.view?.()
    for (let index = at + delta; index in steps; index += delta) {
      const { target, view } = steps[index]!
      if (view && view !== options.view?.()) await options.show?.(view)
      if (ended) return
      if (target && !onScreen(target)) continue
      at = index
      moving = false
      tour.drive(index)
      options.onStep?.(steps[index]!)
      return
    }
    moving = false
    if (delta > 0) tour.destroy()
    else if (from) await options.show?.(from)
  }

  const tour = driver({
    animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    duration: 200,
    popoverClass: 'guide-box',
    stagePadding: 6,
    stageRadius: 10,
    overlayOpacity: 0.6,
    disableActiveInteraction: true,
    // A stray tap on the dimmed page neither closes nor advances it.
    overlayClickBehavior: 'none',
    allowKeyboardControl: false,
    showButtons: ['next', 'previous', 'close'],
    prevBtnText: labels.back,
    closeBtnLabel: labels.skip,
    steps: steps.map((step) => ({
      element: step.target ? () => find(step.target!)! : undefined,
      popover: { title: options.text(step) },
    })),
    onNextClick: () => void move(1),
    onPrevClick: () => void move(-1),
    onPopoverRender: ({ wrapper, title, footer, closeButton, previousButton, nextButton }) => {
      const next = hasNext()
      nextButton.textContent = next ? labels.next : labels.done
      closeButton.textContent = labels.skip
      closeButton.hidden = !next
      previousButton.hidden = at === 0
      footer.prepend(closeButton)
      if (options.fresh) {
        const label = document.createElement('span')
        label.className = 'guide-new'
        label.textContent = labels.fresh
        title.prepend(label, ' ')
      }
      const to = steps[at]?.to
      if (to) {
        const open = document.createElement('button')
        open.type = 'button'
        open.className = 'guide-open'
        open.textContent = labels.open
        open.addEventListener('click', () => {
          opened = true
          tour.destroy()
          options.open(to)
        })
        nextButton.after(open)
      }
      wrapper.setAttribute('aria-modal', 'true')
    },
    onDestroyed: () => {
      if (ended) return
      ended = true
      events.abort()
      if (before && before !== options.view?.()) void options.show?.(before)
      options.onEnd(opened)
      // After driver.js's own attempt, which a guide of several steps loses.
      setTimeout(() => {
        if (opener instanceof HTMLElement && opener !== document.body) {
          opener.focus({ preventScroll: true })
        }
      })
    },
  })

  // The page under the guide holds still: its own keys and swipes are for later.
  const capture = { capture: true, signal: events.signal }
  window.addEventListener(
    'keydown',
    (event) => {
      if (['Tab', 'Enter', ' '].includes(event.key)) return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      event.stopImmediatePropagation()
      if (event.key === 'Escape') tour.destroy()
      else if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) void move(1)
      else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) void move(-1)
      else return
      event.preventDefault()
    },
    capture,
  )
  window.addEventListener('touchstart', (event) => event.stopPropagation(), capture)

  void move(1)
  return () => tour.destroy()
}
