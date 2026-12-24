<template>
  <section class="month">
    <div v-if="state === 'loading'" class="loading" role="status">
      <span class="visually-hidden">{{ loadingText }}</span>
      <span v-for="row in 14" :key="row" class="skeleton" aria-hidden="true" />
    </div>
    <p v-else-if="state === 'unavailable'" class="state">{{ unavailableText }}</p>
    <template v-else>
      <p v-if="refreshing" class="state refreshing" role="status">
        <span class="spinner" aria-hidden="true" />
        {{ refreshingText }}
      </p>
      <p v-if="offlineText" class="state offline">{{ offlineText }}</p>
      <p v-if="hijriNote" class="hijri-note">{{ hijriNote }}</p>
      <div
        ref="wrap"
        class="table-wrap"
        tabindex="0"
        role="region"
        :aria-label="tableLabel"
      >
        <table class="table">
          <caption class="visually-hidden">{{ tableLabel }}</caption>
          <thead>
            <tr>
              <th scope="col" class="date-col">{{ dateLabel }}</th>
              <th
                v-for="column in columns"
                :key="column.prayer"
                scope="col"
                class="prayer-col"
              >
                {{ column.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="row.date"
              :class="{ today: row.today, band: weekBand(row.date) }"
              :aria-current="row.today ? 'date' : undefined"
            >
              <th scope="row" class="date-col">
                <span class="day">{{ row.day }}</span>
                <span class="weekday">{{ row.weekday }}</span>
                <span class="hijri" :title="row.hijriFull">({{ row.hijriDay }})</span>
              </th>
              <td
                v-for="entry in row.entries"
                :key="entry.prayer"
                class="prayer-col"
                :class="{ current: entry.current }"
              >
                <TimeText :text="entry.time" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: one month of times, scrollable, prop-driven.
import { nextTick, ref, watch } from 'vue'
import TimeText from '../atoms/TimeText.vue'
import type { MonthDayRow } from '~/composables/usePrayerMonth'
import { weekBand } from '~/utils/monthBands'

const props = withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    columns?: { prayer: string; label: string }[]
    rows?: MonthDayRow[]
    dateLabel?: string
    tableLabel?: string
    loadingText?: string
    unavailableText?: string
    offlineText?: string
    refreshing?: boolean
    refreshingText?: string
    /** The Hijri months the month covers, with its label. */
    hijriNote?: string
  }>(),
  {
    columns: () => [],
    rows: () => [],
    dateLabel: 'Date',
    tableLabel: 'Monthly prayer times',
    loadingText: 'Loading…',
    unavailableText: 'Prayer times are unavailable.',
    offlineText: '',
    refreshing: false,
    refreshingText: 'Updating…',
    hijriNote: '',
  },
)

// A month opens on today, not on the 1st: today's row is centred once per
// month shown. A revalidation of the same month leaves the scroll alone.
const wrap = ref<HTMLElement | null>(null)
watch(
  () => props.rows[0]?.date,
  async () => {
    await nextTick()
    const box = wrap.value
    const today = box?.querySelector<HTMLElement>('tbody tr.today')
    if (!box || !today) return
    const offset =
      today.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    box.scrollTop = Math.max(0, offset - box.clientHeight / 2 + today.offsetHeight / 2)
  },
  { immediate: true, flush: 'post' },
)
</script>

<style scoped>
.month {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  min-height: 0;
  flex: 1;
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
  block-size: 3rem;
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
  flex: 1;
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
  font-size: clamp(0.7rem, 3vw, 0.9rem);
  font-variant-numeric: tabular-nums;
}
.table th,
.table td {
  padding: var(--space-1) 0.05rem;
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
  /* Full names, never "Syu…": a smaller size and no ellipsis. */
  font-size: clamp(0.56rem, 2.5vw, 0.75rem);
  text-overflow: clip;
}
.table tbody tr.band {
  background: color-mix(in srgb, var(--fg) 9%, transparent);
}
.table tbody tr.today {
  background: color-mix(in srgb, var(--primary) 14%, transparent);
}
.table td.current {
  font-weight: 700;
  color: var(--accent-text);
}
.date-col {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  width: 2.6rem;
  text-align: start;
  padding-inline-start: var(--space-3);
  background: var(--surface);
}
.table tbody tr.band .date-col {
  background: color-mix(in srgb, var(--fg) 9%, var(--surface));
}
.table tbody tr.today .date-col {
  background: color-mix(in srgb, var(--primary) 14%, var(--surface));
}
.table thead .date-col {
  background: var(--surface-2);
  z-index: 2;
}
.day {
  font-weight: 600;
}
.weekday {
  display: block;
  font-size: var(--text-xs);
  opacity: 0.7;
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
.prayer-col {
  width: auto;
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
