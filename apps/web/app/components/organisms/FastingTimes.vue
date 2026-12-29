<template>
  <section class="times" aria-labelledby="fasting-times">
    <header class="head">
      <h3 id="fasting-times" class="title">{{ t('fasting.times.title') }}</h3>
      <p class="muted">{{ district }}</p>
    </header>
    <p v-if="state === 'loading'" class="muted" role="status">{{ t('state.loading') }}</p>
    <p v-else-if="state === 'unavailable'" class="muted">{{ t('state.unavailable') }}</p>
    <template v-else-if="chart">
      <p v-if="stale" class="muted" role="status">{{ t('state.offline') }}</p>
      <table class="lines">
        <thead>
          <tr>
            <td />
            <th scope="col">{{ t('fasting.times.today') }}</th>
            <th scope="col">{{ t('fasting.times.ramadan') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in chart.lines" :key="line.prayer">
            <th scope="row">
              <span
                class="dot"
                :style="{ background: prayerColor(line.prayer) }"
                aria-hidden="true"
              />
              {{ line.label }}
            </th>
            <td>{{ line.today || '—' }}</td>
            <td>{{ line.ramadan || '—' }}</td>
          </tr>
        </tbody>
      </table>
      <PrayerTrendChart
        state="ready"
        :series="chart.series"
        :days="days"
        :axis="chart.axis"
        :y-ticks="chart.yTicks"
        :x-ticks="xTicks"
        :band="band"
        :band-label="t('fasting.times.band')"
        :gap="chart.gap"
        :chart-label="t('fasting.times.title')"
        :date-label="t('month.date')"
      />
      <p class="visually-hidden">{{ t('fasting.times.gap') }}</p>
      <p v-if="endsOn" class="muted">{{ t('fasting.times.ends', { date: endsOn }) }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: when a fast begins and ends, over the months
// left to repay in. One chart whose axis leaves out the hours in between, so a
// change of minutes still shows.
import { useI18n } from 'vue-i18n'
import PrayerTrendChart from './PrayerTrendChart.vue'
import { prayerColor } from '~/utils/chart'
import type { FastingTimesChart } from '~/utils/fasting'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    stale?: boolean
    /** The reader's district, translated. */
    district: string
    days?: { date: string; label: string; entries: Record<string, number> }[]
    chart?: FastingTimesChart
    xTicks?: { index: number; label: string }[]
    band?: { from: number; to: number }
    /** The last day with times, written out, when they stop early. */
    endsOn?: string
  }>(),
  {
    stale: false,
    days: () => [],
    chart: undefined,
    xTicks: () => [],
    band: undefined,
    endsOn: '',
  },
)

const { t } = useI18n()
</script>

<style scoped>
.times {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.times p,
.title {
  margin: 0;
}
.title {
  font-size: var(--text-md);
}
/* Two bands and a break need more height than one line. */
.times :deep(.chart-wrap) {
  min-block-size: 16rem;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: var(--space-4);
}
.lines {
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
.lines th,
.lines td {
  padding: var(--space-2) 0;
  font-weight: 600;
  text-align: end;
}
.lines thead th {
  font-size: var(--text-sm);
  font-weight: 400;
  color: var(--muted);
}
.lines th:first-child {
  text-align: start;
}
.dot {
  display: inline-block;
  margin-inline-end: var(--space-2);
  inline-size: 0.6rem;
  block-size: 0.6rem;
  border-radius: 50%;
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
</style>
