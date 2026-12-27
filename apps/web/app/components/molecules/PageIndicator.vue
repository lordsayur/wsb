<template>
  <nav class="page-indicator" :class="{ vertical }" :aria-label="label">
    <button
      v-for="page in pages"
      :key="page.id"
      ref="dots"
      type="button"
      class="dot"
      :class="{ 'is-current': page.id === modelValue }"
      :aria-label="page.label"
      :aria-current="page.id === modelValue ? 'page' : undefined"
      :aria-pressed="page.id === modelValue"
      :style="{ '--on': page.id === modelValue ? 1 : 0 }"
      @click="emit('update:modelValue', page.id)"
    >
      <span class="visually-hidden">{{ page.label }}</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: one dot per home slide, or per page
// of the summary when vertical; tapping selects and
// the current slide is marked for assistive tech.
import { ref } from 'vue'

export interface PageOption {
  id: string
  label: string
}

defineProps<{
  pages: PageOption[]
  modelValue: string
  label: string
  /** Stacked, for pages that turn up and down. */
  vertical?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [id: string] }>()

const dots = ref<HTMLElement[]>([])

/** How much of each slide shows, 0..1: the pill stretches between dots as a
 *  drag moves. Drawn straight to the DOM, once a frame. */
function paint(shares: number[]) {
  dots.value.forEach((dot, index) =>
    dot.style.setProperty('--on', String(shares[index] ?? 0)),
  )
}

defineExpose({ paint })
</script>

<style scoped>
.page-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  /* The dots follow the surface they sit on: the deck's chrome uses the
     theme's accent, the summary's overlay sets its own. */
  --dot-color: var(--primary);
}
/* The button is the 44px target; the visible dot is drawn inside it. The
   negative margin keeps the taller target from spreading the chrome apart. */
.dot {
  display: grid;
  place-items: center;
  /* 44px each, overlapping nothing: the row stays compact by its small dots. */
  inline-size: 2.75rem;
  block-size: 2.75rem;
  margin-block: -1.05rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  cursor: pointer;
}
.dot::before {
  content: '';
  inline-size: calc(0.4rem + 1rem * var(--on));
  block-size: 0.4rem;
  border-radius: var(--radius-pill);
  background: var(--dot-color);
  opacity: calc(0.35 + 0.65 * var(--on));
}
.vertical {
  flex-direction: column;
}
.vertical .dot {
  margin-block: 0;
}
.vertical .dot::before {
  inline-size: 0.4rem;
  block-size: calc(0.4rem + 1rem * var(--on));
}
.dot:focus-visible {
  outline-color: var(--dot-color);
  outline-offset: -0.5rem;
}
</style>
