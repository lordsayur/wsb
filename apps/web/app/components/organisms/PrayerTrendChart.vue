<template>
  <section class="trend">
    <p v-if="state === 'loading'" class="state">{{ loadingText }}</p>
    <p v-else-if="state === 'unavailable'" class="state">{{ unavailableText }}</p>
    <template v-else>
      <p v-if="period" class="period" aria-live="polite">{{ period }}</p>
      <p v-if="refreshing" class="state refreshing" role="status">
        <span class="spinner" aria-hidden="true" />
        {{ refreshingText }}
      </p>
      <p v-if="offlineText" class="state offline">{{ offlineText }}</p>

      <div
        v-if="prayerOptions.length || hasOutliers"
        class="legend"
        data-guide="graph-prayers"
        role="group"
        :aria-label="filterLabel"
        @keydown="onGroupKeydown"
      >
        <button
          v-for="option in prayerOptions"
          :key="option.prayer"
          type="button"
          class="chip"
          :class="{ off: !visible.includes(option.prayer) }"
          :aria-pressed="visible.includes(option.prayer)"
          @click="emit('togglePrayer', option.prayer)"
        >
          <span
            class="swatch"
            :style="{ background: prayerColor(option.prayer) }"
            aria-hidden="true"
          />
          {{ option.label }}
        </button>

        <button
          v-if="hasOutliers"
          type="button"
          class="chip toggle"
          :aria-pressed="hideOutliers"
          @click="emit('toggleOutliers')"
        >
          <span class="strike" aria-hidden="true" />
          {{ outlierLabel }}
          <span class="count" aria-hidden="true">{{ outlierCount }}</span>
        </button>
      </div>

      <div class="chart-wrap" dir="ltr">
        <div class="y-axis" aria-hidden="true">
          <span
            v-for="tick in yTicks"
            :key="tick.value"
            class="y-label"
            :style="{ top: `${percentY(tick.value)}%` }"
          >
            {{ tick.label }}
          </span>
        </div>

        <div class="plot">
          <span
            v-if="band && bandLabel"
            class="band-label"
            :style="{ insetInlineStart: `${percentX(band.from)}%` }"
            aria-hidden="true"
          >
            {{ bandLabel }}
          </span>
          <svg
            class="chart"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="img"
            :aria-label="chartLabel"
          >
            <rect
              v-if="band"
              class="band"
              :x="percentX(band.from)"
              :width="percentX(band.to) - percentX(band.from)"
              y="0"
              height="100"
            />
            <line
              v-for="tick in yTicks"
              :key="`y${tick.value}`"
              class="grid"
              x1="0"
              x2="100"
              :y1="percentY(tick.value)"
              :y2="percentY(tick.value)"
              vector-effect="non-scaling-stroke"
            />
            <line
              v-for="tick in xTicks"
              :key="`gx${tick.index}`"
              class="grid faint"
              :x1="percentX(tick.index)"
              :x2="percentX(tick.index)"
              y1="0"
              y2="100"
              vector-effect="non-scaling-stroke"
            />
            <g v-if="gap" class="gap">
              <rect
                x="0"
                width="100"
                :y="percentY(gap.to)"
                :height="percentY(gap.from) - percentY(gap.to)"
              />
              <line
                v-for="edge in [gap.from, gap.to]"
                :key="edge"
                x1="0"
                x2="100"
                :y1="percentY(edge)"
                :y2="percentY(edge)"
                vector-effect="non-scaling-stroke"
              />
            </g>
            <path
              v-for="line in series"
              :key="line.prayer"
              :d="pathFor(line)"
              :stroke="prayerColor(line.prayer)"
              fill="none"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
            />
          </svg>

          <template v-if="showPoints">
            <span
              v-for="point in points"
              :key="`${point.prayer}-${point.index}`"
              class="dot"
              :style="{
                left: `${percentX(point.index)}%`,
                top: `${percentY(point.value)}%`,
                background: prayerColor(point.prayer),
              }"
              :title="point.label"
            />
          </template>
        </div>

        <div class="x-axis" aria-hidden="true">
          <span
            v-for="(tick, position) in xTicks"
            :key="`x${tick.index}`"
            class="x-label"
            :class="{
              start: position === 0,
              end: position === xTicks.length - 1,
            }"
            :style="{ left: `${percentX(tick.index)}%` }"
          >
            {{ tick.label }}
          </span>
        </div>
      </div>

      <!-- A table grows to its rows whatever its own size says, so a box hides it. -->
      <div class="visually-hidden">
        <table>
          <caption>{{ chartLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ dateLabel }}</th>
              <th v-for="line in series" :key="line.prayer" scope="col">
                {{ line.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(day, index) in days" :key="day.date">
              <th scope="row">{{ day.label }}</th>
              <td v-for="line in series" :key="line.prayer">
                {{ line.times[index] }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: line chart of prayer times over a date range.
import { computed } from 'vue'
import { prayerColor, scaleX, scaleY, seriesPath } from '~/utils/chart'
import type {
  ChartPrayerOption,
  ChartSeries,
} from '~/composables/usePrayerChart'
import type { PrayerName } from '@wsb/core'
import { onGroupKeydown } from '~/utils/rovingFocus'

interface ChartDay {
  date: string
  label: string
  entries: Partial<Record<PrayerName, number>>
}

const props = withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    series?: ChartSeries[]
    days?: ChartDay[]
    axis?: { min: number; max: number; step: number }
    yTicks?: { value: number; label: string }[]
    xTicks?: { index: number; label: string }[]
    /** The entries to filter by; none hides the chips. */
    prayerOptions?: ChartPrayerOption[]
    /** Days to shade, by index, both ends included. */
    band?: { from: number; to: number }
    /** Names the shaded days, inside their top edge. */
    bandLabel?: string
    /** A break in the y axis, drawn across the plot between two values. */
    gap?: { from: number; to: number }
    visible?: PrayerName[]
    filterLabel?: string
    chartLabel?: string
    /** The selected period, named: "October 2026", "2026", "Oct 12 – Oct 18". */
    period?: string
    dateLabel?: string
    loadingText?: string
    unavailableText?: string
    offlineText?: string
    refreshing?: boolean
    refreshingText?: string
    hasOutliers?: boolean
    hideOutliers?: boolean
    outlierCount?: number
    outlierLabel?: string
  }>(),
  {
    series: () => [],
    days: () => [],
    axis: () => ({ min: 0, max: 1440, step: 240 }),
    yTicks: () => [],
    xTicks: () => [],
    prayerOptions: () => [],
    band: undefined,
    bandLabel: '',
    gap: undefined,
    visible: () => [],
    filterLabel: 'Entries',
    chartLabel: 'Prayer times',
    period: '',
    dateLabel: 'Date',
    loadingText: 'Loading…',
    unavailableText: 'Prayer times are unavailable.',
    offlineText: '',
    refreshing: false,
    refreshingText: 'Updating…',
    hasOutliers: false,
    hideOutliers: false,
    outlierCount: 0,
    outlierLabel: 'Hide off-scale',
  },
)

const emit = defineEmits<{
  togglePrayer: [prayer: PrayerName]
  toggleOutliers: []
}>()

/** Arrow keys move between chips; Home/End jump to the ends. */
/** Percentage across the plot for a day index. */
function percentX(index: number): number {
  return scaleX(index, props.days.length, 100)
}

/** Percentage down the plot for a minute-of-day value. */
function percentY(value: number): number {
  return scaleY(value, props.axis.min, props.axis.max, 100)
}

function pathFor(line: ChartSeries): string {
  return seriesPath(
    line.values,
    props.days.length,
    100,
    100,
    props.axis.min,
    props.axis.max,
  )
}

/** Dense ranges read better without a marker per day. */
const showPoints = computed(() => props.days.length <= 14)

const points = computed(() =>
  props.series.flatMap((line) =>
    line.values.flatMap((value, index) =>
      value === null
        ? []
        : [
            {
              prayer: line.prayer,
              label: `${props.days[index]?.label ?? ''} — ${line.label} ${line.times[index]}`,
              index,
              value,
            },
          ],
    ),
  ),
)
</script>

<style scoped>
.trend {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  min-height: 0;
  flex: 1;
}
.period {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.chip {
  font: inherit;
  font-size: var(--text-sm);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  /* A finger-sized target; the old chips were 22px tall. */
  min-block-size: 2.25rem;
  padding: 0 var(--space-4);
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--fg);
  cursor: pointer;
}
/* A shown entry reads as neutral with its colour dot; only the hidden ones
   change, so a row of eight chips is not eight yellow outlines. */
.chip[aria-pressed='true'] {
  background: var(--surface-2);
}
.chip.off {
  opacity: 0.55;
  border-style: dashed;
  background: transparent;
}
.chip.off .swatch {
  background: transparent !important;
  box-shadow: inset 0 0 0 2px var(--border);
}
.chip.toggle {
  margin-inline-start: auto;
}
.chip.toggle[aria-pressed='true'] {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--primary-fg);
}
.strike {
  width: 0.8rem;
  height: 2px;
  background: currentColor;
  rotate: -35deg;
}
.count {
  font-size: 0.62rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}
.swatch {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
}
.chart-wrap {
  flex: 1;
  min-height: 10rem;
  display: grid;
  grid-template-columns: 3rem 1fr;
  grid-template-rows: 1fr 1.4rem;
  column-gap: 0.35rem;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.y-axis {
  grid-column: 1;
  grid-row: 1;
  position: relative;
  font-size: 0.65rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.y-label {
  position: absolute;
  inset-inline-end: 0;
  translate: 0 -50%;
  white-space: nowrap;
}
.plot {
  grid-column: 2;
  grid-row: 1;
  position: relative;
  min-width: 0;
}
.chart {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.chart .band {
  fill: color-mix(in srgb, var(--primary) 28%, transparent);
}
.band-label {
  position: absolute;
  z-index: 1;
  inset-block-start: 0;
  inset-inline-end: 0;
  overflow: hidden;
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: center;
  text-overflow: ellipsis;
  color: var(--fg);
}
.chart .gap rect {
  fill: var(--surface);
}
.chart .gap line {
  stroke: var(--muted);
  stroke-dasharray: 3 4;
}
.chart .grid {
  stroke: var(--border);
  stroke-width: 1;
}
.chart .grid.faint {
  opacity: 0.45;
}
.dot {
  position: absolute;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  translate: -50% -50%;
  pointer-events: none;
}
.x-axis {
  grid-column: 2;
  grid-row: 2;
  position: relative;
}
.x-label {
  position: absolute;
  bottom: 0;
  translate: -50% 0;
  font-size: 0.65rem;
  color: var(--muted);
  white-space: nowrap;
}
.x-label.start {
  translate: 0 0;
}
.x-label.end {
  translate: -100% 0;
}
.state {
  margin: 0.5rem 0;
}
.offline {
  font-size: 0.8rem;
  opacity: 0.75;
}
.refreshing {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  opacity: 0.65;
}
/* The hidden table holds the same values for assistive tech. A table ignores
   width:1px when its columns demand more, so it is clipped in place instead of
   widening the page on a narrow screen. */
.visually-hidden {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  max-width: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  table-layout: fixed;
}
</style>
