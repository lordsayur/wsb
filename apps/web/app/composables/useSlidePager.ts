import { onBeforeUnmount, onMounted } from 'vue'
import { settleSide, springAt } from '~/utils/homeSlides'

// specs/web/spec.md — the home deck's drag: the track follows the finger, then
// springs to a slide. Every frame goes to `paint` rather than a ref, so a drag
// never re-renders a component.

/** Travel before a touch is read as sideways or not. */
const LOCK_DISTANCE = 8
/** Only the last stretch of a drag counts as its speed. */
const SPEED_WINDOW_MS = 80

export interface SlidePagerOptions {
  /** The width of one slide, in px. */
  width: () => number
  /** Draws the track at `shift` slide widths from rest. */
  paint: (shift: number) => void
  /**
   * The slide on that side is now the current one: 1 is the one on the right.
   * The track is painted back at rest once this resolves.
   */
  turned: (side: -1 | 1) => Promise<void>
  /** A drag or a settle began (true) or everything is at rest (false). */
  moving: (moving: boolean) => void
}

const CONTROLS =
  'select, button, a, input, textarea, dialog, [role="menu"], [data-no-swipe]'

export function useSlidePager(options: SlidePagerOptions) {
  /** The track's offset in px; negative shows the slide on the right. */
  let offset = 0
  /** Where a running settle is heading, or null at rest. */
  let heading: number | null = null
  let frame = 0
  let motion: MediaQueryList | null = null

  let phase: 'idle' | 'pending' | 'dragging' = 'idle'
  let startX = 0
  let startY = 0
  let startOffset = 0
  let samples: { x: number; t: number }[] = []

  function draw(next: number) {
    offset = next
    options.paint(next / Math.max(1, options.width()))
  }

  /** Makes the slide the settle is heading for current, without moving it. */
  async function land() {
    cancelAnimationFrame(frame)
    const target = heading
    heading = null
    if (!target) return
    // The slides re-seat in the same task as the repaint, so no frame shows
    // the change of places.
    await options.turned(target < 0 ? 1 : -1)
    startOffset -= target
    draw(offset - target)
  }

  function settle(target: number, speed = 0) {
    cancelAnimationFrame(frame)
    heading = target
    options.moving(true)
    const from = offset
    const began = performance.now()
    const step = (now: number) => {
      const next = springAt(from, target, speed, Math.max(0, now - began))
      if (Math.abs(next - target) < 0.5 || motion?.matches) {
        draw(target)
        void land().then(() => {
          if (phase !== 'dragging' && heading === null) options.moving(false)
        })
        return
      }
      draw(next)
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  /**
   * Turns to a neighbour, as a dot or an arrow key does. The side is asked for
   * after any running settle has landed, since that changes which slide is where.
   */
  async function turn(side: () => -1 | 0 | 1) {
    if (phase === 'dragging') return
    await land()
    settle(-side() * options.width())
  }

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    if (event.touches.length !== 1 || !touch) {
      if (phase === 'dragging') release(0)
      phase = 'idle'
      return
    }
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return
    phase = 'pending'
    startX = touch.clientX
    startY = touch.clientY
    samples = []
  }

  function onTouchMove(event: TouchEvent) {
    const touch = event.touches[0]
    if (phase === 'idle' || !touch) return
    const dx = touch.clientX - startX
    const dy = touch.clientY - startY
    if (phase === 'pending') {
      if (Math.hypot(dx, dy) < LOCK_DISTANCE) return
      if (Math.abs(dx) <= Math.abs(dy)) {
        phase = 'idle'
        return
      }
      phase = 'dragging'
      // Spend only the lock distance, so the slide stays under the finger even
      // when the first move the browser reports is a big one.
      startX += Math.sign(dx) * LOCK_DISTANCE
      options.moving(true)
      // Catch a slide that is still settling where it is, and carry on.
      cancelAnimationFrame(frame)
      startOffset = offset
      void land()
    }
    if (event.cancelable) event.preventDefault()
    samples.push({ x: touch.clientX, t: event.timeStamp })
    samples = samples.filter((item) => event.timeStamp - item.t <= SPEED_WINDOW_MS)
    const width = options.width()
    draw(Math.max(-width, Math.min(width, startOffset + touch.clientX - startX)))
  }

  function release(speed: number, dragged = 0) {
    phase = 'idle'
    const width = options.width()
    settle(settleSide(offset, dragged, speed, width) * width, speed)
  }

  function onTouchEnd(event: TouchEvent) {
    if (phase !== 'dragging') {
      phase = 'idle'
      return
    }
    const last = samples.at(-1)
    const first = samples[0]
    // A finger that stopped before lifting has no speed left.
    const held = last ? event.timeStamp - last.t > SPEED_WINDOW_MS : true
    const elapsed = first && last ? last.t - first.t : 0
    const speed = !held && elapsed > 0 ? (last!.x - first!.x) / elapsed : 0
    release(event.type === 'touchcancel' ? 0 : speed, (last?.x ?? startX) - startX)
  }

  // Touches go to the root element, not the track: the reader may start a swipe
  // anywhere on the deck.
  const node = () => document.documentElement
  onMounted(() => {
    motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    node().addEventListener('touchstart', onTouchStart, { passive: true })
    node().addEventListener('touchmove', onTouchMove, { passive: false })
    node().addEventListener('touchend', onTouchEnd)
    node().addEventListener('touchcancel', onTouchEnd)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    node().removeEventListener('touchstart', onTouchStart)
    node().removeEventListener('touchmove', onTouchMove)
    node().removeEventListener('touchend', onTouchEnd)
    node().removeEventListener('touchcancel', onTouchEnd)
  })

  return { turn }
}
