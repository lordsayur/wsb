<template>
  <div class="week-slide">
    <MonthSelector
      class="rise"
      plain
      :label="t('home.weekTitle')"
      :title="weekTitle"
      :current="weekCurrent"
      :prev-label="t('home.prevWeek')"
      :next-label="t('home.nextWeek')"
      :today-label="t('home.thisWeek')"
      @shift="shift"
      @today="reset"
    />

    <WeekPrayerTable
      class="rise"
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

    <NuxtLink class="all rise" :to="prayerTimesLink(district)">
      {{ t('home.allTimes') }}
      <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the weekly slide (`/week`): one week transposed, prayers
// down and days across, with a link to every time.
import { useI18n } from 'vue-i18n'
import MonthSelector from '~/components/molecules/MonthSelector.vue'
import WeekPrayerTable from '~/components/organisms/WeekPrayerTable.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { usePrayerWeek } from '~/composables/usePrayerWeek'
import { useSettings } from '~/composables/useSettings'
import { prayerTimesLink } from '~/utils/query'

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
</script>

<style scoped>
.week-slide {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: clamp(var(--space-2), 1.4vh, var(--space-4));
}
.all {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-block-size: 2.75rem;
  margin-block-start: auto;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-text);
  text-decoration: none;
}
.all:hover {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.chevron:dir(rtl) {
  scale: -1 1;
}
</style>
