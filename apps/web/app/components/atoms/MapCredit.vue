<template>
  <p class="credit">
    {{ t('mosques.map.data') }}:
    <a v-for="[name, url] in CREDITS" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ name }}</a>
  </p>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — atom: whose data the map is made of.
import { useI18n } from 'vue-i18n'

const CREDITS = [
  ['OpenFreeMap', 'https://openfreemap.org'],
  ['© OpenMapTiles', 'https://www.openmaptiles.org/'],
  ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
] as const

const { t } = useI18n()
</script>

<style scoped>
.credit {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-3);
  margin: 0;
  color: var(--muted);
  font-size: var(--text-xs);
}
.credit a {
  color: inherit;
}
</style>
