<template>
  <section class="week">
    <p v-if="state === 'loading'" class="state">{{ loadingText }}</p>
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
                :class="{ today: column.today }"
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
                :class="{ current: cell.current, today: columns[index]?.today }"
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
  min-height: 0;
  flex: 1;
}
.refreshing {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  opacity: 0.65;
}
.table-wrap {
  /* Hugs its rows instead of stretching them to the screen: eight short rows
     read better than eight 140px ones. It scrolls only when it must. */
  flex: 0 1 auto;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  -webkit-overflow-scrolling: touch;
}
.table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  /* Times must stay whole on the narrowest phone; the row header shrinks
     first. The cap is high enough that a desktop column is not 12px text. */
  font-size: clamp(0.66rem, 3vw, 0.95rem);
  font-variant-numeric: tabular-nums;
}
.table tbody tr {
  block-size: clamp(2.6rem, 7.2vh, 3.75rem);
}
.table th,
.table td {
  padding: var(--space-1) 0.02rem;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border-bottom: 1px solid var(--border);
}
.table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--surface-2);
  font-weight: 600;
}
.table td.current {
  font-weight: 700;
  color: var(--primary);
}
.day-col.today {
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}
.entry-col {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  width: clamp(3.5rem, 21vw, 6.75rem);
  text-align: start;
  padding-inline-start: var(--space-3);
  background: var(--surface);
  font-weight: 600;
  font-size: 0.92em;
}
.table thead .entry-col {
  background: var(--surface-2);
  z-index: 2;
  /* The longest header name must fit its column at every width. */
  font-size: clamp(0.6rem, 2.6vw, 0.8rem);
  text-overflow: clip;
}
.weekday {
  display: block;
  font-size: var(--text-xs);
  opacity: 0.7;
}
.day {
  display: block;
  font-weight: 600;
}
.hijri {
  display: block;
  font-size: var(--text-xs);
  font-weight: 400;
  opacity: 0.7;
}
.hijri-note {
  margin: 0;
  text-align: center;
  font-size: var(--text-xs);
  opacity: 0.75;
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
