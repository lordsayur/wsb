<template>
  <section class="on-backdrop" :class="`is-${background}`" :aria-label="t('fasting.title')">
    <div ref="inkEl" class="ink">
      <FastQuestion
        v-if="year !== null && !saved"
        heading
        :question="t('fasting.ask.today')"
        :detail="detail"
        :options="options"
        @update:model-value="emit('answer', $event === 'yes')"
      />
      <div v-else-if="saved" class="saved">
        <p v-if="saveFailed" role="alert" class="text">{{ t('fasting.saveFailed') }}</p>
        <div v-else role="status">
          <p class="title">{{ t('fasting.ask.saved') }}</p>
          <p v-if="saved === 'no' && !ramadan" class="text">{{ t('fasting.ask.freed') }}</p>
        </div>
        <button type="button" class="undo" @click="emit('undo')">
          {{ t('fasting.ask.undo') }}
        </button>
      </div>

      <template v-if="ramadan">
        <div class="days" aria-hidden="true">
          <span
            v-for="day in ramadan.days"
            :key="day.date"
            class="day"
            :class="[day.state && `is-${day.state}`, { ahead: day.date > today }]"
          >
            <Icon v-if="day.state" :name="MARK_ICONS[day.state]" />
          </span>
        </div>
        <p class="text">{{ counts }}</p>
      </template>
      <section v-if="upcoming.length" class="upcoming" aria-labelledby="home-upcoming">
        <h2 id="home-upcoming" :class="year === null ? 'title' : 'subtitle'">
          {{ t('fasting.upcoming') }}
        </h2>
        <ul class="rows">
          <li v-for="item in upcoming" :key="item.date">
            <strong>{{ dayName(item.date) }}</strong>
            <span class="text">{{ t('fasting.year', { year: yearText(item.year) }) }}</span>
          </li>
        </ul>
      </section>
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: Home's fasting page. In Ramadan it logs today
// and shows the month so far; on a planned day it asks about the repayment. It
// also lists the repayments planned for the next few days.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCompactDate, formatNumber, formatShortDate, shiftDate } from '@wsb/core'
import FastQuestion from '../molecules/FastQuestion.vue'
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'
import { MARK_ICONS, type RamadanDay } from '~/utils/fasting'

const props = withDefaults(
  defineProps<{
    today: string
    /** The Ramadan under way, or the one today repays; null asks nothing. */
    year?: number | null
    /** Repayments planned for the next few days, soonest first. */
    upcoming?: { date: string; year: number }[]
    /** A Ramadan's year in both calendars. */
    yearText: (year: number) => string
    /** What was just answered: it can be undone until the reader moves on. */
    saved?: 'yes' | 'no' | null
    /** Set in Ramadan only. */
    ramadan?: { days: RamadanDay[] } | null
    saveFailed?: boolean
    background?: BackgroundStyle
  }>(),
  { year: null, upcoming: () => [], saved: null, ramadan: null, saveFailed: false, background: DEFAULT_BACKGROUND },
)
const emit = defineEmits<{ answer: [fasted: boolean]; undo: [] }>()

const { t, locale } = useI18n()
const n = (value: number) => formatNumber(value, locale.value)

/** The buttons change places under the reader; keep a keyboard among them. */
const inkEl = ref<HTMLElement | null>(null)
watch(
  () => props.saved,
  () => {
    if (!inkEl.value?.contains(document.activeElement)) return
    void nextTick(() => inkEl.value?.querySelector('button')?.focus({ preventScroll: true }))
  },
)

const repaying = (year: number) =>
  `${t('fasting.plan.forYear')} ${t('fasting.year', { year: props.yearText(year) })}`
const dayName = (date: string) =>
  date === shiftDate(props.today, 1)
    ? `${t('dates.tomorrow')}, ${formatShortDate(date, locale.value)}`
    : formatCompactDate(date, locale.value)

const detail = computed(() => {
  const day = props.ramadan?.days.find((item) => item.date === props.today)
  if (day) return t('fasting.log.day', { day: n(day.day) })
  return props.year === null ? '' : repaying(props.year)
})
const options = computed(() =>
  props.ramadan
    ? [
        { id: 'yes', label: t('fasting.log.fasted'), icon: 'lucide:check' },
        { id: 'no', label: t('fasting.log.missed'), icon: 'lucide:x' },
      ]
    : [
        { id: 'yes', label: t('fasting.ask.yes'), icon: 'lucide:check' },
        { id: 'no', label: t('fasting.ask.no'), icon: 'lucide:x' },
      ],
)
const counts = computed(() => {
  const past = props.ramadan?.days.filter((day) => day.date <= props.today) ?? []
  const of = (state: RamadanDay['state']) =>
    n(past.filter((day) => day.state === state).length)
  return t('fasting.log.counts', { fasted: of('fasted'), missed: of('missed') })
})
</script>

<style scoped>
/* One level in from `on-backdrop`, so what is inside takes the backdrop's ink. */
.ink {
  --fg: var(--summary-fg);
  --muted: var(--summary-muted);
  --primary: var(--summary-accent);
  --primary-fg: var(--bg);
  --accent-text: var(--summary-accent);
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  /* Clear of the page dots at the side. */
  padding-inline-end: var(--space-3);
  color: var(--fg);
}
.text {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
.title {
  margin: 0;
}
.undo {
  min-block-size: 2.75rem;
  margin-block-start: var(--space-4);
  padding-inline: var(--space-5);
  border: 1px solid var(--muted);
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.upcoming > * {
  margin: 0;
}
.title {
  font-size: min(var(--text-display), 8.4vw);
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
.title:lang(ar),
.title:lang(ms-Arab) {
  letter-spacing: 0;
}
.subtitle {
  font-size: var(--text-md);
}
.rows {
  padding: 0;
  list-style: none;
}
.rows li {
  display: flex;
  flex-direction: column;
  padding-block: var(--space-3);
}
.rows li + li {
  border-block-start: 1px solid color-mix(in srgb, var(--fg) 22%, transparent);
}
.days {
  display: grid;
  grid-template-columns: repeat(10, 1.4rem);
  gap: var(--space-2);
}
.day {
  display: grid;
  place-items: center;
  block-size: 1.4rem;
  border: 1px solid var(--muted);
  border-radius: var(--radius-sm);
  font-size: 0.85rem;
}
.day.ahead {
  opacity: 0.4;
}
.day.is-fasted {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--primary-fg);
}
</style>
