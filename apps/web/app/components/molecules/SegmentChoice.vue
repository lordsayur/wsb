<template>
  <fieldset class="segment-choice">
    <legend>{{ label }}</legend>
    <div class="segments">
      <label v-for="option in options" :key="option.value" :class="{ chosen: option.value === modelValue }">
        <input
          type="radio"
          :name="name"
          :value="option.value"
          :checked="option.value === modelValue"
          @change="emit('update:modelValue', option.value)"
        />
        {{ option.label }}
      </label>
    </div>
  </fieldset>
</template>

<script setup lang="ts" generic="T extends string">
// specs/recitations/spec.md — molecule: one of a few, side by side. Native radios, so the
// arrow keys and the screen reader work by themselves.
import { useId } from 'vue'

defineProps<{ label: string; modelValue: T; options: readonly { value: T; label: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
const name = useId()
</script>

<style scoped>
.segment-choice {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  font-size: var(--text-sm);
}
legend {
  margin-block-end: var(--space-1);
  padding: 0;
}
.segments {
  display: flex;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}
label {
  position: relative;
  flex: 1 1 0;
  display: grid;
  place-items: center;
  min-block-size: 2.75rem;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-md);
  text-align: center;
  cursor: pointer;
}
label.chosen {
  background: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
}
label:focus-within:has(:focus-visible) {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
input {
  position: absolute;
  inset: 0;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
</style>
