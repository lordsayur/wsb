<template>
  <div
    ref="sheet"
    class="bottom-sheet"
    tabindex="-1"
    :class="{ dragging: offset > 0 }"
    :style="offset > 0 ? { translate: `0 ${offset}px` } : undefined"
    role="dialog"
    :aria-label="label"
    data-no-swipe
    @touchstart.passive="onTouchStart"
    @touchmove="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
  >
    <!-- Looks like a drag handle; a tap or a screen reader closes with it. -->
    <button
      type="button"
      class="grip"
      :aria-label="closeLabel"
      @click="emit('close')"
    />
    <div ref="body" class="body">
      <slot />
    </div>
    <div v-if="$slots.base" class="base">
      <slot name="base" />
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: a card that rises from the bottom edge. The
// `base` slot stays put under the thumb; the rest scrolls on a short screen.
// Closing is the caller's job: the handle and a swipe down only ask for it.
import { onMounted, ref } from 'vue'

defineProps<{ label: string; closeLabel: string }>()
const emit = defineEmits<{ close: [] }>()

/** A drag this far, or a quick flick, closes the sheet. */
const CLOSE_DISTANCE = 80
const FLICK_SPEED = 0.5
const LOCK_DISTANCE = 8

const sheet = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const offset = ref(0)

onMounted(() => sheet.value?.focus({ preventScroll: true }))

let phase: 'idle' | 'pending' | 'dragging' = 'idle'
let startX = 0
let startY = 0
let lastY = 0
let lastTime = 0
let speed = 0

function onTouchStart(event: TouchEvent) {
  phase = 'idle'
  const touch = event.touches[0]
  const target = event.target
  if (event.touches.length !== 1 || !touch || !(target instanceof Element)) return
  // A menu or scrim opened from inside the sheet owns its own touches.
  if (target.closest('[role="menu"], [data-no-swipe]') !== sheet.value) return
  // Scrolled content goes back to its top before the sheet moves.
  if (body.value?.contains(target) && body.value.scrollTop > 0) return
  phase = 'pending'
  startX = touch.clientX
  startY = lastY = touch.clientY
  lastTime = event.timeStamp
  speed = 0
}

function onTouchMove(event: TouchEvent) {
  const touch = event.touches[0]
  if (phase === 'idle' || !touch) return
  const dx = touch.clientX - startX
  const dy = touch.clientY - startY
  if (phase === 'pending') {
    if (Math.hypot(dx, dy) < LOCK_DISTANCE) return
    phase = dy > Math.abs(dx) ? 'dragging' : 'idle'
    if (phase === 'idle') return
  }
  if (event.cancelable) event.preventDefault()
  const elapsed = event.timeStamp - lastTime
  if (elapsed > 0) speed = (touch.clientY - lastY) / elapsed
  lastY = touch.clientY
  lastTime = event.timeStamp
  offset.value = Math.max(0, dy)
}

function onTouchEnd(event: TouchEvent) {
  if (phase !== 'dragging') {
    phase = 'idle'
    return
  }
  phase = 'idle'
  // A finger that stopped before lifting has no speed left.
  const flicked = event.timeStamp - lastTime < 100 && speed > FLICK_SPEED
  if (event.type === 'touchend' && (offset.value > CLOSE_DISTANCE || flicked)) {
    // The offset stays, so the sheet leaves from where the finger let go.
    emit('close')
    return
  }
  offset.value = 0
}
</script>

<style scoped>
.bottom-sheet {
  position: fixed;
  inset-inline: 0;
  inset-block-end: 0;
  z-index: var(--z-sheet);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-inline-size: 34rem;
  max-block-size: calc(100dvh - var(--safe-top) - var(--space-4));
  margin-inline: auto;
  padding: 0 calc(var(--space-4) + var(--safe-right))
    calc(var(--space-4) + var(--safe-bottom))
    calc(var(--space-4) + var(--safe-left));
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  border: 1px solid var(--border);
  border-block-end: 0;
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--shadow);
  touch-action: pan-y;
}
/* The card takes focus on open only so the keyboard starts inside it. */
.bottom-sheet:focus {
  outline: none;
}
@media (max-width: 40rem) {
  .bottom-sheet {
    border-inline: 0;
  }
}
.grip {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: 100%;
  block-size: 1.75rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}
.grip::before {
  content: '';
  inline-size: 2.5rem;
  block-size: 0.25rem;
  border-radius: var(--radius-pill);
  background: var(--border);
}
.body {
  min-block-size: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Room for focus rings inside the scroller. */
  padding: var(--space-1);
  margin: calc(-1 * var(--space-1));
}
.base {
  padding-block-start: var(--space-3);
  border-block-start: 1px solid var(--border);
}
</style>
