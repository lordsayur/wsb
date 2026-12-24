<template>
  <button
    type="button"
    class="reveal-chip"
    :class="{ revealed }"
    :disabled="revealed || disabled"
    :aria-pressed="revealed"
    @click="emit('reveal')"
  >
    <Icon :name="icon" aria-hidden="true" />
    <span class="text">
      <template v-if="revealed">{{ value }}</template>
      <template v-else>{{ label }}</template>
    </span>
  </button>
</template>

<script setup lang="ts">
// specs/quran/spec.md — molecule: one reveal latch. It shows the button label
// until used, then the revealed value; once revealed it is inert.
withDefaults(
  defineProps<{
    label: string
    value: string
    icon: string
    revealed: boolean
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{ reveal: [] }>()
</script>

<style scoped>
.reveal-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  /* Room for two lines, so revealing a value never moves the page. */
  min-block-size: 4.25rem;
  padding: var(--space-2);
  font: inherit;
  font-size: 0.8rem;
  line-height: 1.25;
  text-align: center;
  color: var(--fg);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  cursor: pointer;
}
.text {
  max-inline-size: 100%;
  overflow-wrap: anywhere;
}
.reveal-chip :deep(svg) {
  color: var(--muted);
}
.reveal-chip:disabled {
  cursor: default;
}
.reveal-chip.revealed {
  font-weight: 600;
  background: color-mix(in srgb, var(--primary) 18%, transparent);
  border-color: color-mix(in srgb, var(--primary) 45%, transparent);
}
.reveal-chip.revealed:disabled {
  opacity: 1;
}
</style>
