<template>
  <section class="background">
    <p class="heading">{{ label }}</p>
    <div class="options" role="group" :aria-label="label" @keydown="onGroupKeydown">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        :aria-pressed="option.value === background"
        @click="emit('update:background', option.value)"
      >
        <!-- The aurora has no drawing: its swatch is the reader's own accent. -->
        <span class="swatch">
          <img
            v-if="option.value !== 'aurora'"
            :src="`/patterns/thumb-${option.value}-${theme}.webp`"
            width="96"
            height="60"
            alt=""
          />
        </span>
        <span class="name">{{ option.label }}</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: the summary backdrop choice, prop-driven: a
// small picture of each design, as it looks in the current theme.
import type { BackgroundStyle } from '~/utils/background'
import { DEFAULT_MODE, type ThemeMode } from '~/utils/theme'
import { onGroupKeydown } from '~/utils/rovingFocus'

export interface BackgroundOption {
  value: BackgroundStyle
  label: string
}

withDefaults(
  defineProps<{
    label: string
    background: BackgroundStyle
    options: BackgroundOption[]
    theme?: ThemeMode
  }>(),
  { theme: DEFAULT_MODE },
)

const emit = defineEmits<{ 'update:background': [value: BackgroundStyle] }>()
</script>

<style scoped>
.background {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.heading {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
}
.options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4rem;
}
.options button {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.25rem;
  font: inherit;
  font-size: 0.8rem;
  line-height: 1.2;
  color: var(--fg);
  text-align: center;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: transparent;
  cursor: pointer;
}
.swatch {
  display: block;
  block-size: 2.75rem;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--primary) 45%, var(--surface-2));
}
.swatch img {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}
.name {
  display: grid;
  flex: 1;
  place-items: center;
  padding-block-end: 0.1rem;
}
.options button[aria-pressed='true'] {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
}
/* A short, wide screen: one row, so the panel stays under the top edge. */
@media (max-height: 480px) {
  .options {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .swatch {
    block-size: 1.75rem;
  }
}
</style>
