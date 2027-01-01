<template>
  <ul class="sites">
    <li v-for="item in items" :key="item.id">
      <h3 class="name">{{ item.name }}</h3>
      <p class="verdict" :class="{ met: item.met }">
        <Icon :name="item.met ? 'lucide:check' : 'lucide:x'" aria-hidden="true" />
        {{ item.verdict }}
      </p>
      <MoonFacts class="facts" :facts="item.facts" />
    </li>
  </ul>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — organism: the sighting evening from every site.
import MoonFacts from '../molecules/MoonFacts.vue'
import type { MoonSiteItem } from '~/utils/moon'

defineProps<{ items: MoonSiteItem[] }>()
</script>

<style scoped>
.sites {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: var(--space-3) var(--space-4);
  align-items: baseline;
  padding-block: var(--space-5);
}
li + li {
  border-block-start: 1px solid var(--border);
}
.name {
  margin: 0;
  font-size: var(--text-md);
}
.verdict {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-sm);
  color: var(--muted);
}
.verdict.met {
  color: var(--success);
}
.facts {
  --fact-size: 6.25rem;
  grid-column: 1 / -1;
}
.facts :deep(.value) {
  font-size: var(--text-md);
}
</style>
