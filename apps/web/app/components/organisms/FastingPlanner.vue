<template>
  <section class="planner" aria-labelledby="fasting-plan">
    <h2 id="fasting-plan" class="visually-hidden">{{ t('fasting.plan.title') }}</h2>
    <p v-if="!open.length && !repayments.length" class="muted" data-guide="fasts-plan">
      {{ t(balances.length ? 'fasting.balance.repaid' : 'fasting.plan.nothing') }}
    </p>
    <template v-else>
      <div v-if="current" class="target">
        <template v-if="open.length > 1">
          <label class="visually-hidden" for="fasting-target">{{ t('fasting.plan.forYear') }}</label>
          <select id="fasting-target" v-model="target">
            <option v-for="row in open" :key="row.year" :value="row.year">
              {{ yearName(row.year) }}
            </option>
          </select>
        </template>
        <strong v-else>{{ yearName(current.year) }}</strong>
        <p role="status" class="muted">
          {{ t('fasting.plan.toPlan', { count: formatNumber(current.toPlan, locale) }) }}
        </p>
      </div>
      <p v-else role="status" class="muted">
        {{ t(owed ? 'fasting.plan.full' : 'fasting.balance.repaid') }}
      </p>
      <p v-if="current && !repayments.length" class="muted">{{ t('fasting.plan.hint') }}</p>
      <MonthSelector
        :label="formatMonth(month, locale)"
        :title="formatMonth(month, locale)"
        :current="month === monthOf(today)"
        :prev-label="t('fasting.plan.prev')"
        :next-label="t('fasting.plan.next')"
        :today-label="t('fasting.plan.today')"
        @shift="shift"
        @today="month = monthOf(today)"
      />
      <FastingCalendar
        data-guide="fasts-plan"
        :label="formatMonth(month, locale)"
        :cells="cells"
        :today="today"
        @pick="(date) => emit('toggle', date, target)"
      />
      <p class="first-day">
        <Icon :name="MARK_ICONS.ramadan" class="icon" aria-hidden="true" />
        <span class="visually-hidden">
          {{ firstDay }}
          <template v-if="unsure">
            {{ t(ramadan.tentative ? 'dates.tag.tentative' : 'fasting.first.estimated') }}
          </template>
        </span>
        <strong aria-hidden="true">
          {{ t('fasting.first.short', { date: formatCompactDate(ramadan.start, locale) }) }}
        </strong>
        <span v-if="unsure" class="tag" aria-hidden="true">{{ t('fasting.first.tag') }}</span>
      </p>
      <slot />
      <section v-if="listed.length" class="list" aria-labelledby="fasting-list">
        <h3 id="fasting-list" class="subtitle">{{ t('fasting.plan.list') }}</h3>
        <ul v-if="rows.length" class="rows">
          <li v-for="item in rows" :key="item.date" class="row" :class="`is-${item.status}`">
            <Icon :name="MARK_ICONS[item.status]" class="icon" aria-hidden="true" />
            <div class="what">
              <p>
                <span aria-hidden="true">{{ formatCompactDate(item.date, locale) }}</span>
                <span class="visually-hidden">{{ dayName(item.date) }}</span>
              </p>
              <p class="muted">
                {{ yearText(item.year) }}
                <span :class="item.status === 'blocked' ? 'warning' : 'visually-hidden'">
                  {{ t(`fasting.plan.status.${item.status}`) }}
                </span>
              </p>
            </div>
            <button
              type="button"
              class="clear"
              :aria-label="t('fasting.plan.remove', { date: dayName(item.date) })"
              @click="emit('toggle', item.date, item.year)"
            >
              <Icon name="lucide:x" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <button
          v-if="brief.length < listed.length"
          type="button"
          class="more"
          :aria-expanded="showAll"
          @click="showAll = !showAll"
        >
          {{
            showAll
              ? t('fasting.plan.less')
              : t('fasting.plan.all', { count: formatNumber(listed.length, locale) })
          }}
        </button>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
// specs/fasting/spec.md — organism: choose a year, then the days that repay it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatCompactDate,
  formatDate,
  formatDayNumber,
  formatMonth,
  formatNumber,
  formatWeekday,
  monthDates,
  monthOf,
  repaymentOrder,
  shiftMonth,
  type Ramadan,
} from '@wsb/core'
import FastingCalendar from '../molecules/FastingCalendar.vue'
import MonthSelector from '../molecules/MonthSelector.vue'
import {
  MARK_ICONS,
  type FastingCell,
  type RepaymentItem,
  type YearBalance,
} from '~/utils/fasting'

const props = defineProps<{
  balances: YearBalance[]
  repayments: RepaymentItem[]
  today: string
  /** The latest Ramadan begun, repaid before the older ones. */
  latestYear: number
  /** The next Ramadan, which ends the days to repay in. */
  ramadan: Ramadan
  /** The months that hold a day to pick, as `YYYY-MM`. */
  firstMonth: string
  lastMonth: string
  /** Whether a date may be picked at all, from core. */
  allowed: (date: string) => boolean
  /** A Ramadan's year in both calendars. */
  yearText: (year: number) => string
}>()
const emit = defineEmits<{ toggle: [date: string, year: number] }>()

const { t, locale } = useI18n()
const yearName = (year: number) => t('fasting.year', { year: props.yearText(year) })
const dayName = (date: string) =>
  `${formatWeekday(date, locale.value)}, ${formatDate(date, locale.value)}`

const unsure = computed(() => props.ramadan.tentative || props.ramadan.estimated)
const firstDay = computed(() => {
  const { year, start } = props.ramadan
  return t(unsure.value ? 'fasting.first.expected' : 'fasting.first.begins', {
    year: props.yearText(year),
    date: dayName(start),
  })
})

/** Years with a day still to plan, in the order core repays them. */
const open = computed(() => repaymentOrder(props.balances, props.latestYear))
/** An archived year's days stay on the calendar, not in the list. */
const listed = computed(() => {
  const away = new Set(props.balances.filter((row) => row.archived).map((row) => row.year))
  return props.repayments.filter((item) => !away.has(item.year))
})
/** Kept short: what needs another day, and the next few planned. */
const BRIEF_DAYS = 3
const brief = computed(() => {
  const next = listed.value.filter((item) => item.status === 'planned').slice(0, BRIEF_DAYS)
  return listed.value.filter((item) => item.status === 'blocked' || next.includes(item))
})
const showAll = ref(false)
const rows = computed(() => (showAll.value ? listed.value : brief.value))
const owed = computed(() => props.balances.some((row) => row.left > 0))
/** The reader's own choice, for as long as it has a day to plan. */
const chosen = ref<number | null>(null)
const current = computed(
  () => open.value.find((row) => row.year === chosen.value) ?? open.value[0],
)
const target = computed({
  get: () => current.value?.year ?? 0,
  set: (year) => (chosen.value = year),
})

const clamp = (value: string) =>
  value < props.firstMonth ? props.firstMonth : value > props.lastMonth ? props.lastMonth : value
const month = ref(clamp(monthOf(props.today)))
const shift = (delta: number) => (month.value = clamp(shiftMonth(month.value, delta)))

const cells = computed<FastingCell[]>(() => {
  const marks = new Map(props.repayments.map((item) => [item.date, item]))
  return monthDates(month.value).map((date) => {
    const item = marks.get(date)
    const first = date === props.ramadan.start
    return {
      date,
      text: formatDayNumber(date, locale.value),
      label: item
        ? `${dayName(date)}, ${yearName(item.year)}, ${t(`fasting.plan.status.${item.status}`)}`
        : first
          ? firstDay.value
          : dayName(date),
      mark: item?.status ?? (first ? 'ramadan' : null),
      disabled: !item && (!current.value || !props.allowed(date)),
    }
  })
})
</script>

<style scoped>
.planner {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.subtitle,
.planner p {
  margin: 0;
}
.subtitle {
  font-size: var(--text-lg);
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
.target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
}
.target select {
  min-block-size: 2.75rem;
  padding-inline: var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
}
/* `.month-selector` grows along a row; here it stands in a column. */
.planner :deep(.month-selector) {
  flex: none;
}
.first-day {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
}
.tag {
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: var(--text-xs);
  color: var(--muted);
}
/* The graph and the list are parts of their own: more room than inside them. */
.planner > :deep(section) {
  margin-block-start: var(--space-6);
}
.list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding-block: var(--space-4);
  border-block-end: 1px solid var(--border);
}
.icon {
  flex: none;
  color: var(--accent-text);
}
.is-blocked .icon {
  color: var(--danger);
}
.warning {
  display: block;
  color: var(--danger);
}
.what {
  flex: 1;
  min-inline-size: 0;
}
.clear {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}
.more {
  align-self: start;
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
</style>
