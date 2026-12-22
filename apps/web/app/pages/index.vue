<template>
  <HomeSummary
    :weekday="weekday"
    :dates="dates"
    :status="dayStatus"
    :busy="dayBusy"
    :current-name="currentName"
    :current-time="currentTime"
    :current-since="currentSince"
    :strip="strip"
    :strip-label="t('home.stripLabel')"
    :current-label="t('home.currentLabel')"
    :next-label="t('home.nextLabel')"
    :next-name="nextName"
    :next-time="nextTime"
    :countdown="nextCountdown"
    :passed-note="passedNote"
    :next-soon="nextSoon"
    :pending-time="t('state.pending')"
    :background="background"
    :district-label="districtLabel"
    :bounds="wallBounds"
    :night-light-on="nightLightOn"
    :night-unlit="nightUnlit"
    :pages="pages"
    :current="'summary'"
    :pages-label="t('home.pages')"
    @select="goTo"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HomeSummary from '~/components/organisms/HomeSummary.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { useSettings } from '~/composables/useSettings'
import { DEFAULT_WALL_BOUNDS } from '~/utils/background'

// specs/web/spec.md — `/` is the dashboard slide: the next entry with its
// countdown, the running one under it, then the day strip. The card is the whole screen, so it carries the
// basmalah and the page dots at its own top. It is the app's base URL, so Add to
// Home Screen saves `/`. Older links keep working: `/?view=month` and a bare
// `/?month=…` open the monthly table, `/?view=day` opens the daily slide, and
// the district rides along in every case.
function firstText(value: unknown): string | undefined {
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === 'string' ? text : undefined
}

definePageMeta({
  layout: 'home',
  middleware: [
    (to) => {
      const district = firstText(to.query.district)
      const query: Record<string, string> = {}
      if (district) query.district = district

      const month = firstText(to.query.month)
      const view = firstText(to.query.view)
      // A bare `month` used to imply the month table, so honour it too.
      if (view === 'month' || (month && view !== 'day')) {
        if (month) query.month = month
        return navigateTo({ path: '/prayer-times', query }, { replace: true })
      }
      if (view === 'day') {
        return navigateTo({ path: '/today', query }, { replace: true })
      }
    },
  ],
})

const { t } = useI18n()
const { background } = useSettings()
const {
  weekday,
  dates,
  dayStatus,
  dayBusy,
  pages,
  goTo,
  currentName,
  currentTime,
  nextName,
  nextTime,
  nextCountdown,
  passedNote,
  nextSoon,
  entries,
  district,
  nightLightOn,
  nightUnlit,
  strip,
} = useHomeDeckContext()

/** "since 06:48" for the running entry; empty before the day's first one. */
const currentSince = computed(() =>
  currentTime.value ? t('home.since', { time: currentTime.value }) : '',
)

/** The reader's chosen district, translated for display. */
const districtLabel = computed(() => t(`district.${district.value}`))

/** The wall's sun/moon boundaries, from today's actual prayer times; a
 *  missing entry (today's times still loading) falls back to the default. */
const wallBounds = computed(() => {
  const minutesOf = (prayer: string) =>
    entries.value.find((entry) => entry.prayer === prayer)?.minutes
  return {
    syuruk: minutesOf('syuruk') ?? DEFAULT_WALL_BOUNDS.syuruk,
    asar: minutesOf('asar') ?? DEFAULT_WALL_BOUNDS.asar,
    maghrib: minutesOf('maghrib') ?? DEFAULT_WALL_BOUNDS.maghrib,
    subuh: minutesOf('subuh') ?? DEFAULT_WALL_BOUNDS.subuh,
  }
})
</script>
