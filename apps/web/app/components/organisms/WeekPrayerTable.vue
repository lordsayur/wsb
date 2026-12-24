<template>
  <section class="week">
    <div v-if="state === 'loading'" class="loading" role="status">
      <span class="visually-hidden">{{ loadingText }}</span>
      <span v-for="row in 9" :key="row" class="skeleton" aria-hidden="true" />
    </div>
    <p v-else-if="state === 'unavailable'" class="state">{{ unavailableText }}</p>
    <template v-else>
      <p v-if="refreshing" class="state refreshing" role="status">
        <span class="spinner" aria-hidden="true" />
        {{ refreshingText }}
      </p>
      <p v-if="offlineText" class="state offline">{{ offlineText }}</p>

      <div
        class="table-wrap"
        tabindex="0"
        role="region"
        :aria-label="tableLabel"
      >
        <table class="table">
          <caption class="visually-hidden">{{ tableLabel }}</caption>
          <thead>
            <tr>
              <th scope="col" class="entry-col">{{ entryLabel }}</th>
              <th
                v-for="column in columns"
                :key="column.date"
                scope="col"
                class="day-col"
                :class="{ today: column.today, past: column.past }"
              >
                <span class="weekday">{{ column.weekday }}</span>
                <span class="day">{{ column.day }}</span>
                <span class="hijri" :title="column.hijriFull">({{ column.hijriDay }})</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.prayer">
              <th scope="row" class="entry-col">{{ row.label }}</th>
              <td
                v-for="(cell, index) in row.cells"
                :key="index"
                class="day-col"
                :class="{ current: cell.current, today: columns[index]?.today, past: columns[index]?.past }"
              >
                <TimeText :text="cell.text" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="hijriNote" class="hijri-note">{{ hijriNote }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: one week transposed, prayers down and days
// across, so a whole week reads without sideways scrolling.
import TimeText from '../atoms/TimeText.vue'
import type { WeekColumn, WeekRow } from '~/composables/usePrayerWeek'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    columns?: WeekColumn[]
    rows?: WeekRow[]
    entryLabel?: string
    tableLabel?: string
    loadingText?: string
    unavailableText?: string
    offlineText?: string
    refreshing?: boolean
    refreshingText?: string
    /** The Hijri months the week covers, with its label. */
    hijriNote?: string
  }>(),
  {
    columns: () => [],
    rows: () => [],
    entryLabel: 'Entry',
    tableLabel: 'Weekly prayer times',
    loadingText: 'Loading…',
    unavailableText: 'Prayer times are unavailable.',
    offlineText: '',
    refreshing: false,
    refreshingText: 'Updating…',
    hijriNote: '',
  },
)
</script>

<style scoped>
.week {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  flex: none;
}
.loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-height: 0;
  overflow: hidden;
}
.loading .skeleton {
  flex: none;
  block-size: clamp(2.6rem, 7.2vh, 3.75rem);
}
.refreshing {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  opacity: 0.65;
}
/* No box and no rules: space and alignment carry the table. It hugs its rows;
   on a very short screen the slide scrolls, not the table. */
.table-wrap {
  /* Times are centred, so the last column may lean into the side padding. */
  margin-inline-end: -0.5rem;
  flex: none;
}
.table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  /* Times must stay whole on the narrowest phone; the row header shrinks
     first. The cap is high enough that a desktop column is not 12px text. */
  font-size: clamp(0.66rem, 3vw, 0.95rem);
  font-variant-numeric: tabular-nums;
}
.table tbody tr {
  block-size: clamp(2.1rem, 5.8vh, 3.5rem);
}
.table th,
.table td {
  padding: 0;
  text-align: center;
  white-space: nowrap;
}
.table thead th {
  padding-block: var(--space-2);
  background: var(--bg);
  font-weight: 500;
}
/* Today is one soft column, rounded where it starts and ends. */
.table .day-col.today {
  background: color-mix(in srgb, var(--primary) 13%, var(--bg));
}
.table thead .day-col.today {
  border-start-start-radius: var(--radius-lg);
  border-start-end-radius: var(--radius-lg);
}
.table tbody tr:last-child .day-col.today {
  border-end-start-radius: var(--radius-lg);
  border-end-end-radius: var(--radius-lg);
}
.table tbody .today {
  font-weight: 600;
}
.table .past {
  color: var(--muted);
}
/* The running entry is the one solid mark in the grid. */
.table td.current .time-text {
  display: grid;
  place-items: center;
  block-size: 1.9rem;
  margin-inline: 0.1rem;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: var(--primary-fg);
  font-weight: 700;
}
.entry-col {
  width: clamp(3.3rem, 15.5vw, 7rem);
}
.table .entry-col {
  text-align: start;
  font-size: max(0.72rem, 0.92em);
  font-weight: 600;
}
/* The corner names the row headers for assistive tech only. */
.table thead .entry-col {
  color: transparent;
}
.weekday,
.hijri {
  display: block;
  font-size: var(--text-xs);
  font-weight: 500;
  color: var(--muted);
}
.day {
  display: grid;
  place-items: center;
  inline-size: 2rem;
  block-size: 2rem;
  margin: 0.15rem auto;
  border-radius: 50%;
  font-size: 1.05rem;
  font-weight: 650;
}
.today .weekday,
.today .hijri {
  color: color-mix(in srgb, var(--fg) 80%, var(--bg));
}
.today .day {
  background: var(--primary);
  color: var(--primary-fg);
}
.hijri-note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
.state {
  margin: var(--space-3) 0;
}
.offline {
  font-size: 0.8rem;
  opacity: 0.75;
}
.table-wrap:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
</style>
