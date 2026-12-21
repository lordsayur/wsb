<template>
  <section class="prayer-list">
    <PrayerRow
      v-for="row in rows"
      :key="row.prayer"
      :label="row.label"
      :time="row.time || pendingTime"
      :current="row.current"
      :next="isNext(row.prayer)"
      :note="noteFor(row.prayer)"
      :note-soon="noteFor(row.prayer) !== '' && noteSoon"
      :class="{ pending: !row.time }"
    />
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: renders rows from core, no time math. The
// countdown sits under the next entry's row; while an entry has just passed,
// that note sits under the entry itself instead.
import { computed } from 'vue'
import PrayerRow from '../molecules/PrayerRow.vue'

export interface PrayerRowModel {
  prayer: string
  label: string
  time: string
  current?: boolean
  /** 1 for the next day's rows shown under the list. */
  dayOffset?: number
  /** Set for today's early rows moved to the bottom before Subuh. */
  trailing?: boolean
}

const props = withDefaults(
  defineProps<{
    rows?: PrayerRowModel[]
    /** The next entry's prayer name; it carries the countdown. */
    countdownKey?: string
    /** Countdown line for the next entry. */
    countdown?: string
    /** The entry that just passed, if its 20-minute window is open. */
    passedKey?: string
    /** Elapsed-duration note ("N m S s passed") for that entry. */
    passedNote?: string
    /** Turns the countdown primary when the next entry is close. */
    noteSoon?: boolean
    pendingTime?: string
  }>(),
  {
    rows: () => [],
    countdownKey: '',
    countdown: '',
    passedKey: '',
    passedNote: '',
    noteSoon: false,
    pendingTime: '--:--',
  },
)

// Next-day rows are keyed "imsak.next"; compare the domain name only.
const prayerOf = (key: string) => key.split('.')[0]

// While a just-passed note is showing it replaces the countdown, so the two
// never appear at once.
function isNext(rowKey: string): boolean {
  return !props.passedNote && !!props.countdown && prayerOf(rowKey) === props.countdownKey
}

function noteFor(rowKey: string): string {
  if (props.passedNote && prayerOf(rowKey) === props.passedKey) {
    return props.passedNote
  }
  if (!props.passedNote && props.countdown && prayerOf(rowKey) === props.countdownKey) {
    return props.countdown
  }
  return ''
}
</script>

<style scoped>
.prayer-list {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-1);
  flex: 1;
  min-block-size: 0;
  /* The deck column already caps the width, so the list lines up with the
     footer under it. */
  inline-size: 100%;
  font-size: clamp(1.1rem, 3.6vh, 1.9rem);
  /* A short landscape phone scrolls the list, never the page. */
  overflow-y: auto;
}
/* A fixed rhythm: rows share the height up to a cap, then the list centres,
   so six entries on a tall phone no longer stretch to 100px each. */
.prayer-list :deep(.prayer-row) {
  flex: 1 1 0;
  min-block-size: 2.75rem;
  max-block-size: 4.75rem;
}
.prayer-list :deep(.prayer-row.pending .time-text) {
  opacity: 0.35;
}
</style>
