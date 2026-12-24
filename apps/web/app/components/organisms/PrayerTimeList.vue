<template>
  <ol class="prayer-list" :aria-label="label">
    <PrayerRow
      v-for="row in shown"
      :key="row.prayer"
      :label="row.label"
      :time="row.time || pendingTime"
      :state="row.state"
      :note="row.state === 'next' ? nextLabel : ''"
      :class="{ pending: !row.time }"
    />
  </ol>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: Today's timeline. Rows come ordered and marked
// by core's day strip; the entry leading the card above is left out here.
import { computed } from 'vue'
import PrayerRow from '../molecules/PrayerRow.vue'

export interface PrayerRowModel {
  prayer: string
  label: string
  time: string
  state: 'past' | 'current' | 'next' | 'later'
}

const props = withDefaults(
  defineProps<{
    rows?: PrayerRowModel[]
    /** Accessible name for the list. */
    label: string
    /** Marks the next entry. */
    nextLabel: string
    /** The entry leading the card above. */
    featured?: string
    pendingTime?: string
  }>(),
  { rows: () => [], featured: '', pendingTime: '--:--' },
)

const shown = computed(() =>
  props.rows.filter((row) => row.prayer !== props.featured),
)
</script>

<style scoped>
.prayer-list {
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  margin: 0;
  /* Room for the current node's halo, which the slide would clip at its edge. */
  padding: 0 0 0 4px;
  list-style: none;
}
.prayer-list:dir(rtl) {
  padding: 0 4px 0 0;
}
/* The rows share the height left over, up to a calm rhythm. */
.prayer-list :deep(.prayer-row) {
  flex: 1 1 2.05rem;
  min-block-size: 2.05rem;
  max-block-size: 3.5rem;
}
/* The placeholder is dim, so a time arriving fades up in place. */
.prayer-list :deep(.time-text) {
  transition: opacity var(--dur-slow) var(--ease-out);
}
.prayer-list :deep(.prayer-row.pending .time-text) {
  opacity: 0.35;
}
</style>
