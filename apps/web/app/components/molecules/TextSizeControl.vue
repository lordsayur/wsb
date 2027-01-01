<template>
  <div class="text-size" role="group" :aria-label="t('recitation.size')" data-guide="recitation-size">
    <button
      type="button"
      :aria-label="t('recitation.smaller')"
      :title="t('recitation.smaller')"
      :disabled="modelValue <= 0"
      @click="emit('update:modelValue', modelValue - 1)"
    >
      <Icon name="lucide:a-arrow-down" aria-hidden="true" />
    </button>
    <button
      type="button"
      :aria-label="t('recitation.larger')"
      :title="t('recitation.larger')"
      :disabled="modelValue >= steps - 1"
      @click="emit('update:modelValue', modelValue + 1)"
    >
      <Icon name="lucide:a-arrow-up" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — molecule: one step smaller or larger.
import { useI18n } from 'vue-i18n'

defineProps<{ modelValue: number; steps: number }>()
const emit = defineEmits<{ 'update:modelValue': [size: number] }>()
const { t } = useI18n()
</script>

<style scoped>
.text-size {
  flex: none;
  display: flex;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
}
button {
  display: grid;
  place-items: center;
  inline-size: 2.6rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font-size: var(--text-xl);
  cursor: pointer;
  touch-action: manipulation;
}
button + button {
  border-inline-start: 1px solid var(--border);
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}
button:disabled {
  color: color-mix(in srgb, var(--fg) 35%, transparent);
  cursor: default;
}
</style>
