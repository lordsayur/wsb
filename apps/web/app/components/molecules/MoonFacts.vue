<template>
  <dl class="facts">
    <div v-for="fact in facts" :key="fact.id">
      <dt>{{ fact.label }}</dt>
      <dd>
        <span class="value">{{ fact.value }}</span>
        <span v-if="fact.needs" class="needs">
          <Icon :name="fact.met ? 'lucide:check' : 'lucide:x'" aria-hidden="true" />
          {{ fact.needs }}
        </span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — molecule: named figures, some against the criterion.
import type { MoonFact } from '~/utils/moon'

defineProps<{ facts: MoonFact[] }>()
</script>

<style scoped>
.facts {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(var(--fact-size, 8.5rem), 1fr));
  gap: var(--space-4) var(--space-5);
}
dt {
  font-size: var(--text-sm);
  color: var(--muted);
}
dd {
  margin: 0;
}
.value {
  display: block;
  font-size: var(--text-lg);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.needs {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-sm);
  color: var(--muted);
}
</style>
