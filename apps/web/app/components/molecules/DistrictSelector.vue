<template>
  <div
    class="district-selector"
    role="radiogroup"
    :aria-label="label"
    @keydown="onGroupKeydown"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="option.value === modelValue"
      :title="option.label"
      :class="{ active: option.value === modelValue }"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: inline district radio group, no offset logic.
import { onGroupKeydown } from '~/utils/rovingFocus'

export interface DistrictOption {
  value: string
  label: string
}

defineProps<{
  label: string
  modelValue: string
  options: DistrictOption[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<style scoped>
.district-selector {
  flex: 1;
  min-width: 0;
  display: flex;
  height: var(--control-h);
  padding: var(--space-1);
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface);
}
.district-selector button {
  /* Sized by the label, not equal thirds: "Brunei dan Muara" stays on one
     line and the short names take what is left. */
  flex: 1 1 auto;
  min-width: 0;
  font: inherit;
  font-size: clamp(0.7rem, 3.1vw, 0.85rem);
  line-height: 1.05;
  white-space: nowrap;
  padding: 0 clamp(0.3rem, 1.9vw, var(--space-3));
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
}
.district-selector button.active {
  background: color-mix(in srgb, var(--fg) 14%, transparent);
  color: var(--fg);
  font-weight: 700;
}
</style>
