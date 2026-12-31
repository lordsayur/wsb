<template>
  <div class="links">
    <button
      v-for="(kind, index) in proofs"
      :key="index"
      type="button"
      class="document"
      :disabled="busy"
      @click="$emit('open', index)"
    >
      <Icon name="lucide:external-link" aria-hidden="true" />
      {{ t('admin.mosques.document', { number: formatNumber(index + 1, locale), kind }) }}
    </button>
    <span v-if="!proofs.length" class="hint">{{ t('admin.mosques.noDocument') }}</span>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: the documents of a request, for an admin to open.
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'

defineProps<{
  /** What each of them is: "PDF". */
  proofs: string[]
  busy?: boolean
}>()
defineEmits<{ open: [index: number] }>()

const { t, locale } = useI18n()
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
}
.document {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
</style>
