<template>
  <div class="locate">
    <p v-if="note" class="note" role="status">{{ note }}</p>
    <button v-if="state !== 'ready'" type="button" :disabled="state === 'locating'" @click="$emit('locate')">
      <Icon name="lucide:map-pin" aria-hidden="true" />
      {{ t(state === 'locating' ? 'mosques.locating' : 'mosques.locate') }}
    </button>
    <button v-else-if="stoppable" type="button" class="stop" @click="$emit('stop')">
      {{ t('mosques.stopLocating') }}
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: asks where the reader is, and says why it is
// not known.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PositionState } from '~/composables/usePosition'

const props = defineProps<{
  state: PositionState
  /** Known, but not in Brunei. */
  away?: boolean
  /** Offers to stop using a known position. */
  stoppable?: boolean
}>()
defineEmits<{ locate: []; stop: [] }>()

const { t } = useI18n()
const note = computed(() => {
  if (props.state === 'denied') return t('mosques.denied')
  if (props.state === 'failed') return t('mosques.failed')
  return props.away ? t('mosques.away') : ''
})
</script>

<style scoped>
.locate {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
}
.locate:empty {
  display: none;
}
.note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
button {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
button.stop {
  padding: 0;
  border: 0;
  color: var(--muted);
  font-weight: 400;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
button:disabled {
  color: var(--muted);
  cursor: progress;
}
</style>
