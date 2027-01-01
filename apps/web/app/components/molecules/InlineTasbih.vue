<template>
  <span
    class="inline-tasbih"
    :class="{ done }"
    :dir="dir"
    data-guide="recitation-count"
    @pointerdown="press"
    @pointermove="onMove"
    @pointerup="release"
    @pointercancel="release"
    @contextmenu.prevent="showMenu"
  >
    <button
      ref="key"
      type="button"
      class="count"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="`${t('recitation.tap')}: ${of}`"
      :aria-description="t('recitation.hold')"
      @click="tap"
      @keydown.down.prevent="showMenu"
    >
      <!-- As wide as it will ever be, so a count never moves the text around it. -->
      <span class="size" aria-hidden="true">{{ n(target) }} / {{ n(target) }}</span>
      <span class="number">
        <Icon v-if="done" name="lucide:check" aria-hidden="true" />
        <template v-else>{{ n(count) }} /</template>
        {{ n(target) }}
      </span>
    </button>
    <!-- An iPhone ticks only for a switch under the finger; see `ticksBySwitch`. The
         button below it still serves a keyboard and a screen reader. -->
    <input
      v-if="switched && !done"
      v-bind="{ '^switch': '' }"
      type="checkbox"
      class="tick"
      tabindex="-1"
      aria-hidden="true"
      @change="tap"
    />
    <!-- In the top layer, over the header; `manual`, or the finger that opened it would
         close it when it lifts. -->
    <span
      v-if="open"
      ref="menu"
      popover="manual"
      class="menu"
      role="menu"
      :aria-label="of"
      @pointerdown.stop
      @keydown.esc.stop="close"
      @keydown.tab="close"
      @keydown.down.prevent="focusNext"
      @keydown.up.prevent="focusNext"
    >
      <button type="button" role="menuitem" :disabled="count === 0" @click="emit('step', -1)">
        <Icon name="lucide:undo-2" aria-hidden="true" />
        {{ t('recitation.undo') }}
      </button>
      <button type="button" role="menuitem" :disabled="count === 0" @click="reset">
        <Icon name="lucide:rotate-ccw" aria-hidden="true" />
        {{ t('recitation.reset') }}
      </button>
    </span>
    <span class="visually-hidden" role="status">{{ done ? t('tasbih.complete') : '' }}</span>
  </span>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — molecule: counts one repetition where it is read. A tap
// counts; holding it opens what takes a count back.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber, repeatDone } from '@wsb/core'
import { ticksBySwitch } from '~/utils/haptics'
import { HOLD_MS, SLACK } from '~/utils/press'

const props = defineProps<{ count: number; target: number }>()
const emit = defineEmits<{ step: [by: 1 | -1]; reset: [] }>()

const { t, locale } = useI18n()
const n = (value: number) => formatNumber(value, locale.value)
/** It stands in Arabic text but is read in the app's language. */
const dir = computed(() => (locale.value === 'ar' || locale.value === 'ms-Arab' ? 'rtl' : 'ltr'))
const done = computed(() => repeatDone(props.target, props.count))
const of = computed(() => t('tasbih.of', { count: n(props.count), target: n(props.target) }))

const switched = ref(false)
onMounted(() => {
  switched.value = ticksBySwitch()
})

// --- Holding ---

const key = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const open = ref(false)
/** The press became a hold, so the click that ends it counts nothing. */
let held = false
let timer: ReturnType<typeof setTimeout> | undefined
let from = { x: 0, y: 0 }

function press(event: PointerEvent) {
  held = false
  clearTimeout(timer)
  if (event.button !== 0 || open.value) return
  from = { x: event.clientX, y: event.clientY }
  timer = setTimeout(() => {
    held = true
    void showMenu()
  }, HOLD_MS)
}
function onMove(event: PointerEvent) {
  if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > SLACK) release()
}
function release() {
  clearTimeout(timer)
}

function tap() {
  if (held) held = false
  else if (open.value) close()
  else if (!done.value) emit('step', 1)
}

// --- The menu ---

const items = () => [...(menu.value?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])]
function focusNext() {
  const all = items()
  all[(all.indexOf(document.activeElement as HTMLButtonElement) + 1) % all.length]?.focus()
}

async function showMenu() {
  clearTimeout(timer)
  if (open.value) return
  open.value = true
  await nextTick()
  const box = menu.value
  const at = key.value?.getBoundingClientRect()
  if (!box || !at) return
  box.showPopover?.()
  const gap = 8
  const { width, height } = box.getBoundingClientRect()
  const left = Math.min(Math.max(gap, at.left + at.width / 2 - width / 2), window.innerWidth - width - gap)
  const below = at.bottom + gap
  const top = below + height < window.innerHeight ? below : at.top - gap - height
  box.style.left = `${left}px`
  box.style.top = `${top}px`
  items()[0]?.focus({ preventScroll: true })
  document.addEventListener('pointerdown', onOutside)
  window.addEventListener('scroll', close, true)
}
function onOutside(event: PointerEvent) {
  // A tap on the counter itself closes it in `tap`.
  if (!key.value?.parentElement?.contains(event.target as Node)) close()
}
function stopListening() {
  document.removeEventListener('pointerdown', onOutside)
  window.removeEventListener('scroll', close, true)
}
function close() {
  if (!open.value) return
  const inside = menu.value?.contains(document.activeElement)
  open.value = false
  stopListening()
  if (inside) key.value?.focus({ preventScroll: true })
}
function reset() {
  emit('reset')
  close()
}
onBeforeUnmount(() => {
  clearTimeout(timer)
  stopListening()
})
</script>

<style scoped>
.inline-tasbih {
  position: relative;
  display: inline-block;
  vertical-align: middle;
  font-family: system-ui, sans-serif;
  font-size: var(--text-sm);
  line-height: 1;
  white-space: nowrap;
  -webkit-touch-callout: none;
}
.count {
  display: inline-grid;
  place-items: center;
  block-size: 1.85rem;
  padding: 0 var(--space-4);
  border: 1px solid color-mix(in srgb, var(--accent-text) 45%, transparent);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--accent-text);
  font: inherit;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
/* A finger's reach without a taller line. */
.count::after,
.tick {
  content: '';
  position: absolute;
  inset: -0.5rem -0.35rem;
}
.count:active {
  background: color-mix(in srgb, var(--accent-text) 20%, var(--surface));
}
.done .count {
  border-color: transparent;
  background: var(--accent-text);
  color: var(--bg);
}
.size,
.number {
  grid-area: 1 / 1;
}
.size {
  visibility: hidden;
}
.number {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
}
.tick {
  margin: 0;
  inline-size: calc(100% + 0.7rem);
  block-size: calc(100% + 1rem);
  opacity: 0;
  cursor: pointer;
  touch-action: manipulation;
}
.menu {
  position: fixed;
  inset: auto;
  z-index: var(--z-popover);
  display: grid;
  min-inline-size: 11rem;
  margin: 0;
  padding: var(--space-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--bg);
  color: var(--fg);
  box-shadow: var(--shadow);
}
.menu button {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-block-size: 2.75rem;
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--text-md);
  text-align: start;
  cursor: pointer;
}
.menu button:hover:enabled {
  background: var(--surface-2);
}
.menu button:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
