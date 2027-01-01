<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { MIN_ALTITUDE, MIN_ELONGATION } from '@wsb/core'
import {
  DISTRICT_SITE,
  FIRST_MOON_YEAR,
  LAST_MOON_YEAR,
  SIGHTING_SITE_IDS,
  comingMonth,
  isSightingSite,
  moonForecast,
  stepMonth,
} from '@wsb/core/moon'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import MonthSelector from '~/components/molecules/MonthSelector.vue'
import MoonFacts from '~/components/molecules/MoonFacts.vue'
import SourceNote from '~/components/molecules/SourceNote.vue'
import MoonSimulator from '~/components/organisms/MoonSimulator.vue'
import MoonSites from '~/components/organisms/MoonSites.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useGuide } from '~/composables/useGuide'
import { useHijriMonths } from '~/composables/useHijriMonths'
import { useDistrict } from '~/composables/usePrayerTimes'
import { useSettings } from '~/composables/useSettings'
import {
  degrees,
  hijriMonthName,
  hijriMonthNames,
  longDay,
  monthTitle,
  parseHijriMonth,
  toCriterionFacts,
  toIjtimakFacts,
  toMoonAnswer,
  toSiteItems,
  type MoonFormat,
} from '~/utils/moon'
import { queryValue } from '~/utils/query'

// specs/moon-sighting/spec.md — `/moon-sighting`: where a month's crescent stands, whether
// it can be seen, and the evening to move through.
const SURVEY_URL = 'https://www.survey.gov.bn'
const YEARS = Array.from(
  { length: LAST_MOON_YEAR - FIRST_MOON_YEAR + 1 },
  (_, i) => FIRST_MOON_YEAR + i,
)

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { timeFormat } = useSettings()
// Without the calendar the page still calculates, so only the first read is waited for.
const { months, state, today } = useHijriMonths()
const ready = computed(() => state.value !== 'loading')

const format = computed<MoonFormat>(() => ({
  t: (key, params) => t(key, params ?? {}),
  locale: locale.value,
  timeFormat: timeFormat.value,
}))

const { district } = useDistrict()
const ownSite = computed(() => DISTRICT_SITE[district.value])

const coming = computed(() => comingMonth(months.value, today.value))
const target = computed(
  () =>
    parseHijriMonth(queryValue(route.query.month), FIRST_MOON_YEAR, LAST_MOON_YEAR) ??
    coming.value,
)
const site = computed(() => {
  const value = queryValue(route.query.site)
  return isSightingSite(value) ? value : ownSite.value
})

type Month = { year: number; month: number }
const keyOf = ({ year, month }: Month) => `${year}-${month}`
function setQuery(name: 'month' | 'site', value: string | null) {
  const { [name]: _, ...query } = route.query
  void router.replace({ query: value ? { ...query, [name]: value } : query })
}
const showMonth = (month: Month) =>
  setQuery('month', keyOf(month) === keyOf(coming.value) ? null : keyOf(month))

const year = computed({
  get: () => target.value.year,
  set: (value) => showMonth({ ...target.value, year: value }),
})
const month = computed({
  get: () => target.value.month,
  set: (value) => showMonth({ ...target.value, month: value }),
})
const chosenSite = computed({
  get: () => site.value,
  set: (value) => setQuery('site', value === ownSite.value ? null : value),
})

const forecast = computed(() => moonForecast(target.value, months.value, today.value))
const evening = computed(() => forecast.value.sites.find((item) => item.site === site.value)!)
const answer = computed(() => toMoonAnswer(forecast.value, site.value, format.value))
const facts = computed(() => [
  ...toCriterionFacts(evening.value, format.value),
  ...toIjtimakFacts(forecast.value, evening.value, format.value),
])

const { start: startGuide } = useGuide('moon', { ready: () => ready.value })

useSeoMeta({ title: () => t('moon.title'), description: () => t('moon.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('moon.title')" :intro="t('moon.intro')">
      <template #actions><GuideButton @click="startGuide" /></template>
    </PageHeader>

    <div v-if="!ready" class="loading" role="status">
      <span class="visually-hidden">{{ t('state.loading') }}</span>
      <span class="skeleton short" aria-hidden="true" />
      <span class="skeleton" aria-hidden="true" />
      <span class="skeleton" aria-hidden="true" />
    </div>

    <template v-else>
      <div class="pickers" data-guide="moon-month">
        <MonthSelector
          class="steps"
          :label="t('moon.month')"
          :title="monthTitle(target, locale)"
          :current="keyOf(target) === keyOf(coming)"
          :prev-label="t('month.prev')"
          :next-label="t('month.next')"
          :today-label="t('moon.coming')"
          @shift="showMonth(stepMonth(target, $event))"
          @today="showMonth(coming)"
        />
        <label>
          <span>{{ t('moon.month') }}</span>
          <select v-model="month">
            <option v-for="(name, i) in hijriMonthNames(locale)" :key="i" :value="i + 1">{{ name }}</option>
          </select>
        </label>
        <label>
          <span>{{ t('moon.year') }}</span>
          <select v-model="year">
            <option v-for="value in YEARS" :key="value" :value="value">
              {{ hijriMonthName({ year: value, month: 1 }, locale).year }}
            </option>
          </select>
        </label>
      </div>

      <section class="answer" aria-labelledby="moon-answer">
        <h2 id="moon-answer">{{ answer.starts }}</h2>
        <p class="muted">{{ answer.basis }}</p>
        <p>{{ answer.verdict }} {{ answer.reason }}</p>
        <MoonFacts :facts="facts" />
      </section>

      <MoonSimulator :key="forecast.evening" :site="site" :evening="forecast.evening" :time-format="timeFormat">
        <label>
          <span>{{ t('moon.site') }}</span>
          <select v-model="chosenSite">
            <option v-for="id in SIGHTING_SITE_IDS" :key="id" :value="id">{{ t(`moon.sites.${id}`) }}</option>
          </select>
        </label>
      </MoonSimulator>

      <section data-guide="moon-sites">
        <h2>{{ t('moon.sitesTitle') }}</h2>
        <p class="muted">{{ t('moon.sitesIntro', { date: longDay(forecast.evening, locale) }) }}</p>
        <MoonSites :items="toSiteItems(forecast.sites, format)" />
      </section>

      <section class="notes">
        <h2>{{ t('moon.notes.title') }}</h2>
        <p>{{ t('moon.notes.limits') }}</p>
        <p>
          {{ t('moon.notes.criterion', { height: degrees(MIN_ALTITUDE, locale), distance: degrees(MIN_ELONGATION, locale) }) }}
        </p>
        <p>{{ t('moon.notes.decision') }}</p>
      </section>

      <SourceNote :label="t('moon.source')" :name="t('moon.sourceName')" :url="SURVEY_URL" />
    </template>
  </PageShell>
</template>

<style scoped>
.loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.loading .skeleton {
  block-size: 12rem;
}
.loading .short {
  block-size: var(--control-h);
}
.pickers {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-4);
}
.steps {
  grid-column: 1 / -1;
  block-size: 2.75rem;
}
label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-sm);
  color: var(--muted);
}
select {
  min-block-size: 2.75rem;
  inline-size: 100%;
  /* Not every browser centres the text of a taller box. */
  padding: calc((2.75rem - 1lh) / 2 - 1px) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: var(--text-md);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
p {
  margin: 0;
}
.answer,
.notes {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.answer h2 {
  font-size: var(--text-2xl);
  line-height: 1.2;
}
.answer .facts {
  margin-block-start: var(--space-3);
}
.muted {
  color: var(--muted);
}
.notes {
  font-size: var(--text-sm);
}
</style>
