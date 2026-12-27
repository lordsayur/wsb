<template>
  <div class="page first">
    <HomeSummary v-bind="summary" />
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
// and under it this month's important dates. The layout's slide scrolls them.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HomeDates from '~/components/organisms/HomeDates.vue'
import HomeSummary from '~/components/organisms/HomeSummary.vue'
import { useHomeDeckContext } from '~/composables/useHomeDeck'
import { useImportantDates } from '~/composables/useImportantDates'
import { useSettings } from '~/composables/useSettings'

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
