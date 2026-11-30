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
    :night-unlit="nightUnlit"
    :pages="pages"
    :current="'summary'"
    :pages-label="t('home.pages')"
    @select="goTo"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { bruneiNow } from '@wsb/core'
import HomeSummary from '~/components/organisms/HomeSummary.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { useSettings } from '~/composables/useSettings'
import { useTheme } from '~/composables/useTheme'
import { DEFAULT_WALL_BOUNDS, wallLight } from '~/utils/background'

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

/** Brunei's own clock, not the browser's — mirrors WallScene's own tracking,
 *  since the prayer-time comparison needs Brunei time regardless of where the
 *  reader's device thinks it is. Only used to know whether the text needs
 *  the moonlit colours; the wall's own lighting keeps its own clock. */
const nowMinutes = ref(bruneiNow().minutes)
let clock = 0
onMounted(() => {
  clock = window.setInterval(() => (nowMinutes.value = bruneiNow().minutes), 60_000)
})
onBeforeUnmount(() => window.clearInterval(clock))

const isNight = computed(
  () => wallLight(nowMinutes.value, wallBounds.value).kind === 'moon',
)
/** The night light off darkens the cement enough that the text needs its own
 *  lighter colours (see HomeSummary's `.night-unlit`). */
const nightUnlit = computed(() => isNight.value && !nightLightOn.value)
</script>
