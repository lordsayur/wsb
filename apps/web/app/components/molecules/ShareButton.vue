<template>
  <div ref="root" class="share">
    <button
      ref="trigger"
      type="button"
      class="share-button"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      @keydown.down.prevent="openMenu"
      @keydown.up.prevent="openMenu"
      @click="toggle"
    >
      <Icon name="lucide:share-2" size="1.15rem" aria-hidden="true" />
    </button>

    <Transition name="pop">
      <div
        v-if="open"
        ref="menuEl"
        class="share-menu"
        role="menu"
        :aria-label="label"
        @keydown="onGroupKeydown"
      >
        <button type="button" role="menuitem" @click="choose('image')">
          {{ imageLabel }}
        </button>
        <button type="button" role="menuitem" @click="choose('formatted')">
          {{ formattedLabel }}
        </button>
        <button type="button" role="menuitem" @click="choose('raw')">
          {{ rawLabel }}
        </button>
      </div>
    </Transition>

    <span class="status" role="status">{{ status }}</span>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: tap opens the image/formatted/raw choice. The
// drawing and clipboard work stay in the shell.
import { nextTick, onBeforeUnmount, ref } from 'vue'
import type { ShareChoice } from '~/utils/share'
import { onGroupKeydown } from '~/utils/rovingFocus'

withDefaults(
  defineProps<{
    label: string
    imageLabel: string
    formattedLabel: string
    rawLabel: string
    /** What just happened, already translated; empty says nothing. */
    status?: string
  }>(),
  { status: '' },
)

const emit = defineEmits<{ share: [choice: ShareChoice]; open: [] }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLElement | null>(null)

function show() {
  if (open.value) return
  open.value = true
  emit('open')
}

/** Keyboard users land on the first choice. */
function openMenu() {
  show()
  nextTick(() => menuEl.value?.querySelector<HTMLElement>('button')?.focus())
}

function toggle(event: MouseEvent) {
  if (open.value) close()
  // A click from Enter or Space has no pointer behind it.
  else if (event.detail === 0) openMenu()
  else show()
}

function choose(choice: ShareChoice) {
  close()
  emit('share', choice)
}

function close() {
  open.value = false
}

/** A tap anywhere else puts the menu away. */
function onPointerdown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  close()
  trigger.value?.focus()
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onPointerdown)
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('pointerdown', onPointerdown)
  })
}
</script>

<style scoped>
.share {
  position: relative;
  display: flex;
}
.share-button {
  font: inherit;
  display: grid;
  place-items: center;
  width: var(--control-h);
  height: var(--control-h);
  padding: 0;
  border-radius: var(--radius-md);
  background: transparent;
  border: 1px solid var(--border);
  color: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.share-menu {
  position: absolute;
  inset-inline-end: 0;
  bottom: calc(100% + 0.35rem);
  z-index: 20;
  min-width: 9rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.4rem;
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}
.share-menu button {
  font: inherit;
  font-size: 0.85rem;
  text-align: start;
  min-block-size: 2.75rem;
  padding: 0.4rem 0.75rem;
  border-radius: var(--radius-sm);
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
}
.share-menu button:hover {
  background: color-mix(in srgb, var(--primary) 15%, transparent);
}
.status {
  position: absolute;
  inset-inline-end: 0;
  bottom: calc(100% + 0.35rem);
  white-space: nowrap;
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-sm);
  font-size: 0.7rem;
  background: var(--surface);
  color: var(--fg);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}
.status:empty {
  display: none;
}
</style>
