<template>
  <section class="today">
    <DayHeading
      class="rise"
      :weekday="weekday"
      :dates="dates"
      :status="status"
      :busy="busy"
    />
    <PrayerCard
      class="rise"
      :lead="lead"
      :up-next="upNext"
      :elapsed-share="elapsedShare"
      :soon="soon"
      :pending-time="pendingTime"
    />
    <PrayerTimeList
      class="rise"
      :rows="rows"
      :featured="lead.prayer"
      :label="listLabel"
      :next-label="nextLabel"
      :pending-time="pendingTime"
    />
    <SourceNote v-bind="source" class="source" />
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: the Today slide. Prop-driven; the deck decides
// what the card holds.
import DayHeading from '../molecules/DayHeading.vue'
import PrayerCard from '../molecules/PrayerCard.vue'
import SourceNote from '../molecules/SourceNote.vue'
import PrayerTimeList, { type PrayerRowModel } from './PrayerTimeList.vue'
import type { HomeEntry } from '~/composables/useHomeDeck'

withDefaults(
  defineProps<{
    weekday: string
    dates: { masihi: string; hijri: string }
    status?: string
    busy?: boolean
    /** The running entry, or the next one before the day's first. */
    lead: HomeEntry
    upNext?: HomeEntry | null
    elapsedShare?: number
    soon?: boolean
    rows: PrayerRowModel[]
    listLabel: string
    nextLabel: string
    source: { label: string; name: string; url: string }
    pendingTime?: string
  }>(),
  { status: '', busy: false, upNext: null, elapsedShare: 0, soon: false, pendingTime: '--:--' },
)
</script>

<style scoped>
.today {
  /* Taller than a very short screen: the slide scrolls, never the list. */
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: clamp(var(--space-4), 2.6vh, var(--space-6));
}
.source {
  margin-block-start: auto;
  justify-content: flex-start;
}
@media (max-height: 480px) {
  .today {
    gap: var(--space-3);
  }
}
</style>
