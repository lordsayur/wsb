<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  bruneiNow,
  canRepayOn,
  daysBetween,
  formatDate,
  formatNumber,
  formatWeekday,
  monthOf,
  shiftDate,
} from '@wsb/core'
import PageShell from '~/components/atoms/PageShell.vue'
import FastQuestion from '~/components/molecules/FastQuestion.vue'
import PageTabs from '~/components/molecules/PageTabs.vue'
import FastingPlanner from '~/components/organisms/FastingPlanner.vue'
import FastingTimes from '~/components/organisms/FastingTimes.vue'
import FastingYears from '~/components/organisms/FastingYears.vue'
import SyncStatus from '~/components/molecules/SyncStatus.vue'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useCloud } from '~/composables/useCloud'
import { useFasting } from '~/composables/useFasting'
import { useFastingTimes } from '~/composables/useFastingTimes'
import { useHijriMonths } from '~/composables/useHijriMonths'
import { useDistrict } from '~/composables/usePrayerTimes'
import { useGuide } from '~/composables/useGuide'
import { useSettings } from '~/composables/useSettings'

// specs/web/spec.md — `/missed-fasts`: the Ramadan fasts the reader missed, and
// the days planned to repay them. Everything stays on the device.
const { t, locale } = useI18n()
const { months, state, today } = useHijriMonths()
const {
  ready,
  saveFailed,
  span,
  balances,
  editable,
  repayments,
  yearText,
  inRamadan,
  daysOf,
  setMissed,
  removeYear,
  setArchived,
  logDay,
  toggle,
  answer,
} = useFasting(
  () => months.value,
  () => today.value,
)

const { cloud, status } = useCloud()
const { district } = useDistrict()
const { timeFormat } = useSettings()
const {
  state: timesState,
  stale: timesStale,
  days: timesDays,
  chart,
  xTicks,
  band,
  endsOn,
} = useFastingTimes(
  () => district.value,
  () => timeFormat.value,
  () => today.value,
  () => span.value.next,
  // Once the calendar settles, so the range is read only once.
  () => ready.value && state.value !== 'loading' && balances.value.length > 0,
)

const n = (value: number) => formatNumber(value, locale.value)
const yearName = (year: number) => t('fasting.year', { year: yearText(year) })
const dayName = (date: string) =>
  `${formatWeekday(date, locale.value)}, ${formatDate(date, locale.value)}`

const loading = computed(() => !ready.value || state.value === 'loading')
const left = computed(() => balances.value.reduce((sum, row) => sum + row.left, 0))
const daysLeft = computed(() => daysBetween(today.value, span.value.next.start))
const due = computed(() => repayments.value.filter((item) => item.status === 'due'))
/** Days one Ramadan after another leave between them for repaying. */
const range = computed(() => ({
  first: monthOf(shiftDate(span.value.latest.end, 1)),
  last: monthOf(span.value.next.start),
}))
const allowed = (date: string) => canRepayOn(months.value, span.value, date)

const route = useRoute()
const tabs = computed(() => [
  { id: 'missed', label: t('fasting.tabs.missed') },
  { id: 'plan', label: t('fasting.tabs.plan') },
])
const tab = ref(route.query.tab === 'missed' ? 'missed' : 'plan')
// With nothing recorded there is nothing to plan: begin with the count.
watch(ready, () => {
  if (!balances.value.length) tab.value = 'missed'
})

const answers = computed(() => [
  { id: 'yes', label: t('fasting.ask.yes'), icon: 'lucide:check' },
  { id: 'no', label: t('fasting.ask.no'), icon: 'lucide:x' },
])

// An app left open overnight comes back to a new day.
function onVisible() {
  if (document.visibilityState === 'visible') today.value = bruneiNow().date
}
onMounted(() => document.addEventListener('visibilitychange', onVisible))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

const { start: startGuide } = useGuide('fasts', {
  ready: () => !loading.value,
  auto: () => !route.query.tab,
  view: () => tab.value,
  show: (view) => (tab.value = view),
})

useSeoMeta({ title: () => t('fasting.title'), description: () => t('fasting.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('fasting.title')">
      <template #actions><GuideButton @click="startGuide" /></template>
      <template v-if="status" #badge>
        <NuxtLink to="/your-data" class="sync-link"><SyncStatus :status="status" /></NuxtLink>
      </template>
      <PageTabs v-model="tab" :label="t('fasting.title')" :tabs="tabs" />
    </PageHeader>

    <div v-if="loading" class="skeletons" role="status">
      <span class="visually-hidden">{{ t('state.loading') }}</span>
      <span v-for="k in 3" :key="k" class="skeleton" aria-hidden="true" />
    </div>

    <template v-else>
      <p v-if="saveFailed" role="alert" class="failed">{{ t('fasting.saveFailed') }}</p>

      <section class="balance" data-guide="fasts-balance" :aria-label="t('fasting.balance.label')">
        <p class="lead">
          <strong>{{ n(left) }}</strong>
          {{ t('fasting.balance.left') }}
        </p>
        <p v-if="!inRamadan" class="muted">{{ t('fasting.balance.days', { days: n(daysLeft) }, daysLeft) }}</p>
      </section>

      <section v-if="due.length" class="block due" aria-labelledby="fasting-due">
        <h2 id="fasting-due" class="title">{{ t('fasting.ask.title') }}</h2>
        <FastQuestion
          v-for="item in due"
          :key="item.date"
          :question="dayName(item.date)"
          :detail="`${t('fasting.plan.forYear')} ${yearName(item.year)}`"
          :options="answers"
          @update:model-value="answer(item.date, $event === 'yes')"
        />
      </section>

      <FastingPlanner
        v-if="tab === 'plan'"
        :balances="balances"
        :repayments="repayments"
        :latest-year="span.latest.year"
        :today="today"
        :first-month="range.first"
        :last-month="range.last"
        :allowed="allowed"
        :ramadan="span.next"
        :year-text="yearText"
        @toggle="toggle"
      >
        <FastingTimes
          data-guide="fasts-times"
          :state="timesState"
          :stale="timesStale"
          :district="t(`district.${district}`)"
          :days="timesDays"
          :chart="chart"
          :x-ticks="xTicks"
          :band="band"
          :ends-on="endsOn ? formatDate(endsOn, locale) : ''"
        />
      </FastingPlanner>
      <FastingYears
        v-else
        data-guide="fasts-missed"
        :balances="editable"
        :latest-year="span.latest.year"
        :current="inRamadan"
        :today="today"
        :days-of="daysOf"
        :year-text="yearText"
        @set="setMissed"
        @log="logDay"
        @remove="removeYear"
        @archive="setArchived"
      />

      <p class="muted storage">
        {{ cloud ? t('cloud.storage', { cloud: t(`cloud.${cloud.provider}`) }) : t('fasting.storage') }}
        <NuxtLink to="/your-data">{{ t(cloud ? 'data.title' : 'data.link') }}</NuxtLink>
      </p>
    </template>
  </PageShell>
</template>

<style scoped>
.skeletons,
.block {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.due {
  gap: var(--space-6);
}
.skeletons .skeleton {
  block-size: 6rem;
}
.title,
.muted,
.failed {
  margin: 0;
}
.title {
  font-size: var(--text-lg);
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
/* The link beside it keeps a finger's height. */
.storage a {
  display: inline-block;
  padding-block: var(--space-3);
  color: var(--accent-text);
  font-weight: 600;
}
.failed {
  color: var(--danger);
}
.balance {
  padding-block: var(--space-4);
}
.balance p {
  margin: 0;
}
.lead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-4);
  font-size: var(--text-lg);
}
.lead strong {
  font-size: var(--text-hero);
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
/* Room between the sections, more than inside them. */
section + section {
  margin-block-start: var(--space-6);
}
</style>
