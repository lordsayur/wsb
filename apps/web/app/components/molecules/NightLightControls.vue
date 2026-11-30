<template>
  <section class="night-light">
    <p class="heading">{{ label }}</p>
    <div class="options" role="group" :aria-label="label" @keydown="onGroupKeydown">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        :aria-pressed="option.value === nightLight"
        @click="emit('update:nightLight', option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: the summary wall's night light choice,
// prop-driven. Follows the app's theme by default; the reader picks an
// explicit on/off here to override it.
import type { NightLightSetting } from '~/composables/useSettings'
import { onGroupKeydown } from '~/utils/rovingFocus'

export interface NightLightOption {
  value: NightLightSetting
  label: string
}

defineProps<{
  label: string
  nightLight: NightLightSetting
  options: NightLightOption[]
}>()

const emit = defineEmits<{ 'update:nightLight': [value: NightLightSetting] }>()
</script>

<style scoped>
.night-light {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.heading {
  margin: 0;
  font-size: 0.8rem;
  opacity: 0.7;
}
.options {
  display: flex;
  gap: 0.4rem;
}
.options button {
  font: inherit;
  font-size: 0.85rem;
  padding: 0.35rem 0.7rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: transparent;
  cursor: pointer;
}
.options button[aria-pressed='true'] {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
}
</style>
