<template>
  <button type="button" class="guide-button" :aria-label="t('guide.show')" :title="t('guide.show')">
    <Icon name="lucide:circle-question-mark" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
// specs/web/spec.md — atom: starts the page's guide again, from the header.
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.guide-button {
  display: grid;
  place-items: center;
  inline-size: var(--control-h);
  block-size: var(--control-h);
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font-size: 1.15rem;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out);
}
.guide-button:hover {
  background: color-mix(in srgb, var(--fg) 9%, transparent);
}
</style>
