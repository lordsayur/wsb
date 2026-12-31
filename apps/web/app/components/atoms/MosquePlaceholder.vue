<template>
  <div class="placeholder" :class="{ small }" :role="small ? 'img' : undefined" :aria-label="small ? t('mosques.noPhoto') : undefined">
    <svg viewBox="0 0 120 72" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M8 66h104" />
      <path d="M30 66V44h52v22" />
      <path d="M36 44c0-13 12-15 20-26 8 11 20 13 20 26" />
      <path d="M56 18v-6" />
      <path d="M51 66V56c0-4 5-5 5-8 0 3 5 4 5 8v10" />
      <path d="M38 58v-6M44 58v-6M68 58v-6M74 58v-6" />
      <path d="M94 66V28h8v38M91 28h14M95 28v-7h6v7M95 21l3-9 3 9" />
    </svg>
    <span v-if="!small">{{ t('mosques.noPhoto') }}</span>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — atom: stands where a mosque has no photo yet.
import { useI18n } from 'vue-i18n'

defineProps<{
  /** The drawing alone, for a thumbnail. */
  small?: boolean
}>()

const { t } = useI18n()
</script>

<style scoped>
.placeholder {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--muted);
  font-size: var(--text-sm);
}
svg {
  inline-size: min(9rem, 60%);
}
.small {
  padding: var(--space-2);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}
.small svg {
  inline-size: 100%;
}
</style>
