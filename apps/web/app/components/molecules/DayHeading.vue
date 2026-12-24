<template>
  <header class="day-heading">
    <h1 class="weekday">{{ weekday }}</h1>
    <DateDisplay :masihi="dates.masihi" :hijri="dates.hijri" />
    <p v-if="place" class="place">{{ place }}</p>
    <DayStatus :text="status" :busy="busy" />
  </header>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: the heading Home and Today share, so the day
// sits in the same spot on both slides. Colours come from the surface.
import DateDisplay from './DateDisplay.vue'
import DayStatus from './DayStatus.vue'

withDefaults(
  defineProps<{
    weekday: string
    dates: { masihi: string; hijri: string }
    /** The chosen district, where the slide shows it. */
    place?: string
    status?: string
    busy?: boolean
  }>(),
  { place: '', status: '', busy: false },
)
</script>

<style scoped>
.day-heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  text-align: start;
}
.weekday {
  margin: 0;
  font-size: var(--text-display);
  font-weight: 750;
  line-height: 1.1;
  letter-spacing: -0.025em;
}
.place {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--heading-muted, var(--muted));
}
.day-heading :deep(.date-display) {
  justify-content: flex-start;
  font-size: var(--text-md);
  color: var(--heading-muted, var(--muted));
}
.day-heading :deep(.masihi) {
  font-weight: 500;
}
.day-heading :deep(.hijri) {
  opacity: 1;
}
.day-heading :deep(.status) {
  margin: var(--space-1) 0 0;
  justify-content: flex-start;
  color: var(--heading-muted, var(--muted));
}
</style>
