<template>
  <main class="week-page">
    <!-- One control row: the week stepper and the shortcut to every time.
         The stepper used to be a second bar under the table. -->
    <header class="head">
      <MonthSelector
        :label="t('home.weekTitle')"
        :title="weekTitle"
        :current="weekCurrent"
        :prev-label="t('home.prevWeek')"
        :next-label="t('home.nextWeek')"
        :today-label="t('home.thisWeek')"
        @shift="shift"
        @today="reset"
      />
      <NuxtLink class="link" :to="allTimesTo">
        <Icon name="lucide:calendar-days" aria-hidden="true" />
        <span class="link-text">{{ t('home.allTimes') }}</span>
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </header>

    <WeekPrayerTable
      :state="state"
      :columns="columns"
      :rows="rows"
      :entry-label="t('home.entryLabel')"
      :table-label="t('home.weekTableLabel', { period: weekTitle })"
      :loading-text="t('state.loading')"
      :unavailable-text="t('state.unavailable')"
      :offline-text="stale ? t('state.offline') : ''"
      :refreshing="refreshing"
      :refreshing-text="t('state.refreshing')"
      :hijri-note="hijriSpan ? `${t('hijri.label')}: ${hijriSpan}` : ''"
    />
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MonthSelector from '~/components/molecules/MonthSelector.vue'
import WeekPrayerTable from '~/components/organisms/WeekPrayerTable.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { usePrayerWeek } from '~/composables/usePrayerWeek'
import { useSettings } from '~/composables/useSettings'
import { prayerTimesLink } from '~/utils/query'

// specs/web/spec.md — `/week` is the weekly slide: one week transposed, prayers
// down the y axis and days across the x axis, with a shortcut to every time.
definePageMeta({ layout: 'home' })

const { t, locale } = useI18n()
const { district, date } = useHomeDeckContext()
const { timeFormat } = useSettings()

const {
  title: weekTitle,
  current: weekCurrent,
  columns,
  hijriSpan,
  rows,
  state,
  stale,
  refreshing,
  shift,
  reset,
} = usePrayerWeek(
  () => district.value,
  () => locale.value,
  () => timeFormat.value,
  () => date.value,
)

const allTimesTo = computed(() => prayerTimesLink(district.value))
</script>

<style scoped>
.week-page {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.link {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  block-size: var(--control-h);
  padding-inline: var(--space-4);
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
  color: var(--fg);
}
/* A very narrow phone keeps the stepper wide and the shortcut as an icon. */
@media (max-width: 22rem) {
  .link-text {
    display: none;
  }
}
.link:hover {
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}
.chevron {
  opacity: 0.6;
}
@media (min-width: 768px) {
  .week-page {
    max-width: none;
  }
}
</style>
