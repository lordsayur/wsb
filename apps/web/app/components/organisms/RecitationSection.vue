<template>
  <section class="recitation" :data-part="part.id" :aria-labelledby="`part-${part.id}`">
    <h2 :id="`part-${part.id}`" tabindex="-1">{{ t(`recitation.parts.${part.id}`) }}</h2>
    <RecitationText
      :blocks="part.blocks"
      :counts="counts"
      @step="(block, by) => emit('step', block, by)"
      @reset="emit('reset', $event)"
    />
  </section>
</template>

<script setup lang="ts">
// specs/yasin-tahlil/spec.md — organism: one part, read from top to bottom.
import { useI18n } from 'vue-i18n'
import type { RecitationBlock, RecitationPart } from '@wsb/core'
import RecitationText from './RecitationText.vue'

defineProps<{ part: RecitationPart; counts: Readonly<Record<string, number>> }>()
const emit = defineEmits<{ step: [block: RecitationBlock, by: 1 | -1]; reset: [block: RecitationBlock] }>()
const { t } = useI18n()
</script>

<style scoped>
.recitation {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding-block-end: var(--space-6);
}
.recitation + .recitation {
  padding-block-start: var(--space-6);
  border-block-start: 1px solid var(--border);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 800;
  text-align: center;
}
h2:focus {
  outline: none;
}
</style>
