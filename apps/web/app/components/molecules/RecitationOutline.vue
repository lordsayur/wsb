<template>
  <nav class="outline" :aria-label="t('recitation.outline')" data-guide="recitation-outline">
    <button
      v-for="id in parts"
      :key="id"
      type="button"
      :aria-current="id === current ? 'location' : undefined"
      @click="emit('jump', id)"
    >
      {{ t(`recitation.parts.${id}`) }}
    </button>
  </nav>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — molecule: the parts of the page, the one being read marked.
import { useI18n } from 'vue-i18n'
import type { RecitationPartId } from '@wsb/core'

defineProps<{ parts: readonly RecitationPartId[]; current: RecitationPartId }>()
const emit = defineEmits<{ jump: [id: RecitationPartId] }>()
const { t } = useI18n()
</script>

<style scoped>
.outline {
  flex: 1;
  min-inline-size: 0;
  display: flex;
}
button {
  flex: 1 1 auto;
  min-block-size: 2.75rem;
  padding: 0 var(--space-2);
  border: 0;
  border-block-end: 2px solid transparent;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-sm);
  white-space: nowrap;
  cursor: pointer;
}
button[aria-current] {
  border-block-end-color: var(--primary);
  color: var(--fg);
  font-weight: 700;
}
</style>
