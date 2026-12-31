<template>
  <button
    type="button"
    class="favourite"
    :class="{ on, labelled }"
    :aria-pressed="on"
    :aria-label="t('mosques.favourite.name', { name })"
    @click="$emit('toggle')"
  >
    <Icon name="lucide:star" aria-hidden="true" />
    <span v-if="labelled" aria-hidden="true">{{ t('mosques.favourite.label') }}</span>
  </button>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — atom: the star that makes a mosque a favourite.
import { useI18n } from 'vue-i18n'

defineProps<{
  /** The mosque's. */
  name: string
  on: boolean
  /** With its word beside it, where there is room. */
  labelled?: boolean
}>()
defineEmits<{ toggle: [] }>()

const { t } = useI18n()
</script>

<style scoped>
.favourite {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  min-inline-size: 2.75rem;
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.favourite svg {
  font-size: var(--text-xl);
}
.labelled {
  padding: 0 var(--space-5);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--fg);
}
.on,
.on svg {
  color: var(--accent-text);
}
.labelled.on {
  color: var(--fg);
}
.on :deep(path) {
  fill: currentcolor;
}
</style>
