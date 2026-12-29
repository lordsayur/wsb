<template>
  <li class="row" :class="{ past: item.past }">
    <time class="when" :datetime="item.date">
      <span class="day">{{ item.day }}</span>
      <span class="weekday">{{ item.weekday }}</span>
    </time>
    <div class="what">
      <h3 class="name">{{ item.name }}</h3>
      <p class="line">
        <span v-if="item.range">{{ item.range }}</span>
        <span>{{ item.hijri }}</span>
      </p>
      <p v-if="item.about" class="line">{{ item.about }}</p>
      <p v-if="item.daysOff" class="line strong">{{ item.daysOff }}</p>
      <ul v-if="item.tags.length" class="tags">
        <li v-for="tag in item.tags" :key="tag.id" class="tag" :class="tag.id" :data-guide="tag.id === 'tentative' ? 'dates-moon' : undefined">
          {{ tag.label }}
        </li>
      </ul>
    </div>
  </li>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: one important date.
import type { DateItem } from '~/utils/importantDates'

defineProps<{ item: DateItem }>()
</script>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  gap: var(--space-4);
  padding-block: var(--space-4);
}
.past .day,
.past .name,
.past .line.strong {
  color: var(--muted);
}
.when {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
}
.day {
  font-size: var(--text-xl);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.weekday {
  font-size: var(--text-xs);
  color: var(--muted);
}
.what {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.name {
  margin: 0;
  font-size: var(--text-md);
  line-height: 1.35;
}
.line {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--space-4);
  font-size: var(--text-sm);
  color: var(--muted);
}
.line.strong {
  color: var(--fg);
}
.tags {
  margin: var(--space-1) 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.tag {
  padding: 0.1rem var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  font-size: var(--text-xs);
  color: var(--muted);
}
.tag.holiday {
  border-color: var(--primary);
  color: var(--accent-text);
}
.tag.forbidden {
  border-color: var(--danger);
  color: var(--danger);
}
.tag.tentative {
  border-style: dashed;
}
</style>
