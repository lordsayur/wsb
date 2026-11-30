<template>
  <HomeSummary
    :weekday="weekday"
    :dates="dates"
    :status="dayStatus"
    :busy="dayBusy"
    :current-name="currentName"
    :current-time="currentTime"
    :current-label="t('home.currentLabel')"
    :next-label="t('home.nextLabel')"
    :next-name="nextName"
    :next-time="nextTime"
    :countdown="nextCountdown"
    :passed-note="passedNote"
    :next-soon="nextSoon"
    :pending-time="t('state.pending')"
    :background="background"
    :bounds="wallBounds"
    :night-light-on="nightLightOn"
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
import { useTheme } from '~/composables/useTheme'
import { DEFAULT_WALL_BOUNDS } from '~/utils/background'

// specs/web/spec.md — `/summary` is the dashboard slide: the running entry,
// then the next one with its countdown. The card is the whole screen, so it
// carries the basmalah and the page dots at its own top.
definePageMeta({ layout: 'home' })

const { t } = useI18n()
const { background, nightLight } = useSettings()
const { theme } = useTheme()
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
} = useHomeDeckContext()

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

/** By night, whether the wall's lamp is lit: the reader's explicit choice,
 *  or — absent one — the app's own theme (dark theme, dark wall). */
const nightLightOn = computed(() =>
  nightLight.value === null ? theme.value.mode !== 'dark' : nightLight.value === 'on',
)
</script>
