<template>
  <div class="page first">
    <HomeSummary v-bind="summary" />
  </div>

  <div v-if="fasting || upcoming.length" class="page">
    <FastingToday
      v-bind="fasting"
      :today="today"
      :upcoming="upcoming"
      :year-text="yearText"
      :save-failed="saveFailed"
      :background="background"
      @answer="answerToday"
      @undo="undo"
    >
      <NuxtLink :to="fastingLink.to" class="all">
        {{ t(fastingLink.label) }}
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </FastingToday>
  </div>

  <div v-if="moon" class="page">
    <HomeMoon v-bind="moon" :stale="datesStale" :background="background" @retry="loadMoon">
      <NuxtLink class="all" to="/moon-sighting">
        {{ t('moon.all') }}
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </HomeMoon>
  </div>

  <div class="page">
    <HomeMosques
      v-bind="mosquePage"
      :state="mosquesState"
      :stale="mosquesStale"
      :position="positionState"
      :district-label="summary.districtLabel"
      :background="background"
      @retry="loadMosques"
      @locate="locate"
    >
      <NuxtLink class="all" to="/mosques">
        {{ t('mosques.all') }}
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </HomeMosques>
  </div>

  <div class="page">
    <HomeDates
      :state="datesState"
      :stale="datesStale"
      :title="thisMonth.title"
      :items="thisMonth.items"
      :background="background"
      @retry="load"
    >
      <NuxtLink class="all" to="/important-dates">
        {{ t('dates.all') }}
        <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
      </NuxtLink>
    </HomeDates>
  </div>

  <!-- Page one again, so going on from page two is one more step the same way.
       The layout moves the reader back to the real one as soon as it rests. -->
  <div class="page first" inert aria-hidden="true">
    <HomeSummary v-bind="summary" />
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the summary slide (`/`), fed by the deck: the dashboard,
// then fasting on the days it matters, the moon when a crescent is near, the mosques close by, and this month's important
// dates. The layout's slide scrolls them.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { districtAt, mosqueDigest, type District } from '@wsb/core'
import FastingToday from '~/components/organisms/FastingToday.vue'
import HomeDates from '~/components/organisms/HomeDates.vue'
import HomeMoon from '~/components/organisms/HomeMoon.vue'
import HomeMosques from '~/components/organisms/HomeMosques.vue'
import HomeSummary from '~/components/organisms/HomeSummary.vue'
import { useFasting } from '~/composables/useFasting'
import { useHomeMoon } from '~/composables/useHomeMoon'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { useImportantDates } from '~/composables/useImportantDates'
import { useFavouriteMosques } from '~/composables/useFavouriteMosques'
import { useMosques } from '~/composables/useMosques'
import { usePosition } from '~/composables/usePosition'
import { useSettings } from '~/composables/useSettings'
import { formatDistance, hoursText, mosquePath, placeOf, toActivityDays } from '~/utils/mosques'

const props = defineProps<{
  /** The fasting page is on show, or a page is still turning. */
  fastingOpen: boolean
}>()
const emit = defineEmits<{ fasting: [shown: boolean]; moon: [shown: boolean]; place: [district: District | null] }>()

const { t } = useI18n()
const { background, timeFormat } = useSettings()
const {
  date,
  weekday,
  dates,
  dayStatus,
  dayBusy,
  lead,
  upNext,
  nextSoon,
  district,
  strip,
  elapsedShare,
} = useHomeDeckContext()

const {
  months,
  today,
  state: datesState,
  stale: datesStale,
  thisMonth,
  ramadanNote,
  load,
} = useImportantDates(
  () => 'all',
  () => timeFormat.value,
)
const summary = computed(() => ({
  weekday: weekday.value,
  dates: dates.value,
  status: dayStatus.value,
  busy: dayBusy.value,
  lead: lead.value,
  upNext: upNext.value,
  strip: strip.value,
  stripLabel: t('home.stripLabel'),
  elapsedShare: elapsedShare.value,
  nextLabel: t('home.nextLabel'),
  nextSoon: nextSoon.value,
  pendingTime: t('state.pending'),
  background: background.value,
  headingNote: ramadanNote.value,
  districtLabel: t(`district.${district.value}`),
}))

// --- The moon: from seven days before its crescent is looked for ---

const { moon, load: loadMoon } = useHomeMoon(
  () => months.value,
  () => today.value,
  () => district.value,
  () => timeFormat.value,
)
watch(
  () => moon.value !== null,
  (shown) => emit('moon', shown),
  { immediate: true },
)

// --- Mosques: the nearest, and what is on for four days ---

const {
  mosques,
  activities,
  state: mosquesState,
  stale: mosquesStale,
  now,
  format: mosqueFormat,
  prayerMinutes,
  load: loadMosques,
} = useMosques()
const { position, state: positionState, locate } = usePosition()
const { favourites } = useFavouriteMosques()
// specs/web/spec.md — the deck offers this district when another is chosen.
watch(
  () => position.value && districtAt(mosques.value, position.value),
  (place) => emit('place', place),
  { immediate: true },
)
const mosquePage = computed(() => {
  const format = mosqueFormat.value
  const { nearest, nearby, own, others, away } = mosqueDigest({
    mosques: mosques.value,
    activities: activities.value,
    now: now.value,
    position: position.value,
    district: district.value,
    favourites: favourites.value,
    prayerMinutes,
  })
  const liked = (mosque: { id: string }) => favourites.value.includes(mosque.id)
  return {
    away,
    withFavourites: others.some((item) => liked(item.mosque)),
    nearby: nearby.map(({ mosque, km }) => ({
      name: mosque.name,
      to: mosquePath(mosque),
      distance: formatDistance(km, format),
      photo: mosque.photo,
      avatar: mosque.avatar,
    })),
    nearest: nearest && {
      name: nearest.mosque.name,
      to: mosquePath(nearest.mosque),
      distance: formatDistance(nearest.km, format),
      place: placeOf(nearest.mosque, format),
      hours: hoursText(nearest.mosque, now.value.minutes, format),
      photo: nearest.mosque.photo,
      avatar: nearest.mosque.avatar,
      favourite: liked(nearest.mosque),
      directions: { name: nearest.mosque.name, ...nearest.position },
    },
    own: toActivityDays(own, now.value.date, format),
    others: toActivityDays(others, now.value.date, format),
  }
})

// --- Fasting: in Ramadan, on a day planned to repay one, and just before ---

const {
  ready,
  saveFailed,
  span,
  inRamadan,
  days,
  repayments,
  upcoming,
  yearText,
  logDay,
  toggle,
  answer,
} = useFasting(
  () => months.value,
  () => today.value,
)
/** The answer just given, so a wrong tap can be undone until the reader moves on. */
const answered = ref<{ date: string; year: number; fasted: boolean } | null>(null)
const justAnswered = computed(() =>
  answered.value?.date === today.value ? answered.value : null,
)
function settle() {
  answered.value = null
}
watch(
  () => props.fastingOpen,
  (open) => {
    if (!open) settle()
  },
)
function onVisible() {
  if (document.visibilityState === 'hidden') settle()
}
onMounted(() => document.addEventListener('visibilitychange', onVisible))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

/** What today still asks, or has just been told; null once that is done with. */
const fasting = computed(() => {
  if (!ready.value || datesState.value === 'loading') return null
  const ramadan = inRamadan.value ? { days: days.value } : null
  if (justAnswered.value) {
    const { year, fasted } = justAnswered.value
    return { year, saved: fasted ? ('yes' as const) : ('no' as const), ramadan }
  }
  if (ramadan) {
    const logged = ramadan.days.find((day) => day.date === today.value)?.state
    return logged ? null : { year: span.value.latest.year, ramadan }
  }
  const item = repayments.value.find((entry) => entry.date === today.value)
  return item?.status === 'due' ? { year: item.year } : null
})
const fastingLink = computed(() => {
  if (!inRamadan.value) return { label: 'fasting.log.open', to: '/missed-fasts' }
  const missing = days.value.some((day) => day.date < today.value && !day.state)
  return {
    label: missing ? 'fasting.log.earlier' : 'fasting.log.open',
    to: '/missed-fasts?tab=missed',
  }
})
watch(
  () => fasting.value !== null || (ready.value && upcoming.value.length > 0),
  (shown) => emit('fasting', shown),
  { immediate: true },
)

function answerToday(fasted: boolean) {
  if (!fasting.value) return
  answered.value = { date: today.value, year: fasting.value.year, fasted }
  if (inRamadan.value) logDay(today.value, fasted ? 'fasted' : 'missed')
  else answer(today.value, fasted)
}

/** Back to the question, as it stood. */
function undo() {
  if (!justAnswered.value) return
  const { date: day, year, fasted } = justAnswered.value
  if (inRamadan.value) logDay(day, null)
  else {
    // A confirmed day is cleared first; then either is planned again.
    if (fasted) toggle(day, year)
    toggle(day, year)
  }
  settle()
}

// Home stays open for days: a new day may bring a new month or a sighting.
watch(date, () => void load())
</script>

<style scoped>
.page {
  flex: none;
  min-block-size: 100%;
  display: flex;
  flex-direction: column;
  padding-block: var(--page-fade) calc(var(--band) + var(--page-gap));
  scroll-snap-align: start;
  /* However hard the flick, it turns one page. */
  scroll-snap-stop: always;
}
/* Exactly one screen: the dashboard spreads itself over it. */
.page.first {
  block-size: 100%;
}
.all {
  align-self: flex-start;
  /* Focus scrolls it clear of the pattern band, not just into the slide. */
  scroll-margin-block-end: calc(var(--band) + var(--page-gap));
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-block-size: 2.75rem;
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
