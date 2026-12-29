<template>
  <section class="years" aria-labelledby="fasting-years">
    <h2 id="fasting-years" class="visually-hidden">{{ t('fasting.years.title') }}</h2>
    <p v-if="shown.length === 0" class="muted">
      {{ t(archived.length ? 'fasting.years.allArchived' : 'fasting.years.empty') }}
    </p>
    <ul v-else class="rows">
      <li v-for="row in shown" :key="row.year">
        <div class="row" :class="{ foldable: row.cells.length }">
          <div class="what">
            <h3 class="name">
              <button
                v-if="row.cells.length"
                :id="`fasting-year-${row.year}`"
                type="button"
                class="fold"
                :aria-expanded="open === row.year"
                @click="open = open === row.year ? null : row.year"
              >
                {{ t('fasting.year', { year: yearText(row.year) }) }}
              </button>
              <template v-else>{{ t('fasting.year', { year: yearText(row.year) }) }}</template>
            </h3>
            <p v-if="row.settled" class="status">
              <span><Icon name="lucide:check" aria-hidden="true" /> {{ t('fasting.plan.status.done') }}</span>
              <button
                type="button"
                class="archive"
                :aria-label="t('fasting.years.archiveYear', { year: yearText(row.year) })"
                @click="emit('archive', row.year, true)"
              >
                {{ t('fasting.years.archive') }}
              </button>
            </p>
            <p v-else-if="row.left" class="status">
              {{ t('fasting.years.left', { count: n(row.left) }) }}
            </p>
          </div>
          <button
            v-if="row.empty && !(current && row.year === latestYear)"
            type="button"
            class="step"
            :aria-label="t('fasting.years.remove', { year: yearText(row.year) })"
            @click="emit('remove', row.year)"
          >
            <Icon name="lucide:x" aria-hidden="true" />
          </button>
          <button
            v-else-if="!row.cells.length"
            type="button"
            class="step"
            :aria-label="t('fasting.years.fewer', { year: yearText(row.year) })"
            :disabled="row.missed <= row.least"
            @click="emit('set', row.year, row.missed - 1)"
          >
            <Icon name="lucide:minus" aria-hidden="true" />
          </button>
          <output class="count" :aria-label="t('fasting.years.count', { year: yearText(row.year) })">
            {{ n(row.missed) }}
          </output>
          <Icon v-if="row.cells.length" name="lucide:chevron-down" class="chevron" aria-hidden="true" />
          <button
            v-else
            type="button"
            class="step"
            :aria-label="t('fasting.years.more', { year: yearText(row.year) })"
            :disabled="row.missed >= RAMADAN_DAYS"
            @click="emit('set', row.year, row.missed + 1)"
          >
            <Icon name="lucide:plus" aria-hidden="true" />
          </button>
        </div>

        <div v-if="row.cells.length && open === row.year" class="parts">
          <p class="muted">{{ t('fasting.log.hint') }}</p>
          <FastingCalendar
            :label="t('fasting.log.title', { year: yearText(row.year) })"
            :cells="row.cells"
            :today="today"
            @pick="mark(row.year, $event)"
          />
          <div class="undated">
            <span class="what">{{ t('fasting.log.undated') }}</span>
            <button
              type="button"
              class="step"
              :aria-label="t('fasting.years.fewer', { year: yearText(row.year) })"
              :disabled="row.missed <= row.least"
              @click="emit('set', row.year, row.missed - 1)"
            >
              <Icon name="lucide:minus" aria-hidden="true" />
            </button>
            <output class="count" :aria-label="t('fasting.log.undated')">
              {{ n(row.missed - row.dated) }}
            </output>
            <button
              type="button"
              class="step"
              :aria-label="t('fasting.years.more', { year: yearText(row.year) })"
              :disabled="row.missed >= RAMADAN_DAYS"
              @click="emit('set', row.year, row.missed + 1)"
            >
              <Icon name="lucide:plus" aria-hidden="true" />
            </button>
          </div>
        </div>
      </li>
    </ul>

    <details v-if="archived.length" class="archived">
      <summary>{{ t('fasting.years.archived', { count: n(archived.length) }) }}</summary>
      <ul class="rows">
        <li v-for="row in archived" :key="row.year" class="row">
          <div class="what">
            <h3 class="name">{{ t('fasting.year', { year: yearText(row.year) }) }}</h3>
            <p class="muted">{{ t('fasting.years.repaid', { count: n(row.done) }) }}</p>
          </div>
          <button
            type="button"
            class="restore"
            :aria-label="t('fasting.years.restoreYear', { year: yearText(row.year) })"
            @click="emit('archive', row.year, false)"
          >
            {{ t('fasting.years.restore') }}
          </button>
        </li>
      </ul>
    </details>

    <button
      v-if="shown.length && !adding"
      ref="opener"
      type="button"
      class="open"
      @click="openForm"
    >
      <Icon name="lucide:plus" aria-hidden="true" />
      {{ t('fasting.years.add') }}
    </button>
    <form v-else class="add" @submit.prevent="add">
      <label class="visually-hidden" for="fasting-year">{{ t('fasting.years.choose') }}</label>
      <select id="fasting-year" ref="chooser" v-model="chosen">
        <option v-for="value in addable" :key="value" :value="value">
          {{ t('fasting.year', { year: yearText(value) }) }}
        </option>
      </select>
      <button type="submit">{{ t('fasting.years.addChosen') }}</button>
    </form>
  </section>
</template>

<script setup lang="ts">
// specs/fasting/spec.md — organism: how many fasts were missed, year by year. A
// year whose dates can be marked opens to its calendar and the number without one.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RAMADAN_DAYS, formatDate, formatDayNumber, formatNumber, formatWeekday } from '@wsb/core'
import FastingCalendar from '~/components/molecules/FastingCalendar.vue'
import type { FastState, FastingCell, RamadanDay, YearBalance } from '~/utils/fasting'

const props = defineProps<{
  balances: YearBalance[]
  /** The latest Ramadan begun; no later year can be added. */
  latestYear: number
  /** That Ramadan is running: its year is always listed, and open. */
  current: boolean
  today: string
  /** A year's Ramadan by day; empty when it only takes a number. */
  daysOf: (year: number) => RamadanDay[]
  /** A Ramadan's year in both calendars. */
  yearText: (year: number) => string
}>()
const emit = defineEmits<{
  set: [year: number, count: number]
  log: [date: string, state: FastState | null]
  remove: [year: number]
  archive: [year: number, archived: boolean]
}>()

/** A lifetime of Ramadans to choose from. */
const YEARS_BACK = 70

const { t, locale } = useI18n()
const n = (value: number) => formatNumber(value, locale.value)

const shown = computed(() =>
  props.balances
    .filter((row) => !row.archived)
    .map((row) => ({ ...row, cells: cellsOf(row.year) })),
)
const archived = computed(() => props.balances.filter((row) => row.archived))

const addable = computed(() => {
  const used = new Set(props.balances.map((row) => row.year))
  return Array.from({ length: YEARS_BACK }, (_, index) => props.latestYear - index).filter(
    (value) => !used.has(value),
  )
})
const chosen = ref(addable.value[0]!)
watch(addable, (list) => {
  if (!list.includes(chosen.value)) chosen.value = list[0]!
})

/** The year whose dates are on show, one at a time. */
const open = ref<number | null>(null)
watch(
  () => (props.current ? props.latestYear : null),
  (year) => {
    if (year) open.value = year
  },
  { immediate: true },
)

function cellsOf(year: number): FastingCell[] {
  return props.daysOf(year).map(({ date, day, state }) => ({
    date,
    text: n(day),
    // The month only where it begins, as a number: a name is too wide in Jawi.
    sub:
      day === 1 || date.endsWith('-01')
        ? `${formatDayNumber(date, locale.value)}/${n(Number(date.slice(5, 7)))}`
        : formatDayNumber(date, locale.value),
    label: [
      t('fasting.log.day', { day: n(day) }),
      formatWeekday(date, locale.value),
      formatDate(date, locale.value),
      t(`fasting.log.${state ?? 'none'}`),
    ].join(', '),
    mark: state,
    disabled: date > props.today,
  }))
}
/** Missed, or cleared again. */
function mark(year: number, date: string) {
  const day = props.daysOf(year).find((item) => item.date === date)
  emit('log', date, day?.state === 'missed' ? null : 'missed')
}

/** The choice of year stays folded until it is wanted. */
const adding = ref(false)
const opener = ref<HTMLButtonElement | null>(null)
const chooser = ref<HTMLSelectElement | null>(null)
function openForm() {
  adding.value = true
  void nextTick(() => chooser.value?.focus())
}

/** Added with one missed day, or opened at none where its dates can be marked. */
function add() {
  const year = chosen.value
  const dated = props.daysOf(year).length > 0
  emit('set', year, dated ? 0 : 1)
  adding.value = false
  if (dated) open.value = year
  void nextTick(() =>
    (dated ? document.getElementById(`fasting-year-${year}`) : opener.value)?.focus(),
  )
}
</script>

<style scoped>
.years {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.name,
.years p {
  margin: 0;
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows > li {
  border-block-end: 1px solid var(--border);
}
.row,
.undated {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}
.row {
  position: relative;
  padding-block: var(--space-5);
}
.fold {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
/* The whole row opens the year; its other buttons stay above. */
.fold::after {
  content: '';
  position: absolute;
  inset: 0;
}
.foldable .step,
.foldable .archive {
  position: relative;
  z-index: 1;
}
/* As wide as a button, so the counts of all years stand in one column. */
.chevron {
  flex: none;
  inline-size: 2.75rem;
  color: var(--muted);
  transition: transform var(--dur-fast) var(--ease-out);
}
.foldable:has([aria-expanded='true']) .chevron {
  transform: rotate(180deg);
}
.parts {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-block-end: var(--space-6);
}
.what {
  flex: 1;
  min-inline-size: 0;
}
.name {
  font-size: var(--text-md);
  font-weight: 650;
}
.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-4);
  color: var(--muted);
}
.count {
  min-inline-size: 2rem;
  font-size: var(--text-xl);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.step {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}
.step:disabled {
  opacity: 0.4;
  cursor: default;
}
.archive,
.open,
.restore {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.open {
  align-self: start;
}
.restore {
  flex: none;
  padding-inline: var(--space-3);
}
.archived summary {
  padding-block: var(--space-4);
  font-size: var(--text-sm);
  color: var(--muted);
  cursor: pointer;
}
.add {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.add select,
.add button {
  min-block-size: 2.75rem;
  padding-inline: var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
}
.add select {
  /* Wide enough for both calendars' years; the button wraps under it if not. */
  flex: 1 1 12rem;
  min-inline-size: 0;
}
.add button {
  font-weight: 600;
  cursor: pointer;
}
</style>
