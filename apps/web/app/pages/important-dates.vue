<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { MORA_PAGE_URL } from '@wsb/data/mora'
import PageShell from '~/components/atoms/PageShell.vue'
import PageTabs from '~/components/molecules/PageTabs.vue'
import SourceNote from '~/components/molecules/SourceNote.vue'
import ImportantDates from '~/components/organisms/ImportantDates.vue'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useImportantDates } from '~/composables/useImportantDates'
import { useGuide } from '~/composables/useGuide'
import { useSettings } from '~/composables/useSettings'
import { DATE_FILTERS, isDateFilter, type DateFilter } from '~/utils/importantDates'
import { queryValue } from '~/utils/query'

// specs/web/spec.md — `/important-dates`: Islamic dates, public holidays and
// school holidays, moved by the recorded moon sightings.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { timeFormat } = useSettings()

const filter = computed<DateFilter>(() => {
  const value = queryValue(route.query.show)
  return isDateFilter(value) ? value : 'all'
})

const { state, stale, next, upcoming, earlier, load } = useImportantDates(
  () => filter.value,
  () => timeFormat.value,
)

const tabs = computed(() =>
  DATE_FILTERS.map((id) => ({ id, label: t(`dates.show.${id}`) })),
)

function show(id: string) {
  void router.replace({ query: id === 'all' ? {} : { show: id } })
}

const { start: startGuide } = useGuide('dates', { ready: () => state.value === 'ready' })

useSeoMeta({ title: () => t('dates.title'), description: () => t('dates.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('dates.title')" :intro="t('dates.intro')">
      <template #actions><GuideButton @click="startGuide" /></template>
    </PageHeader>

    <ImportantDates
      :state="state"
      :stale="stale"
      :next="next"
      :upcoming="upcoming"
      :earlier="earlier"
      @retry="load"
    >
      <template #filter>
        <PageTabs
          data-guide="dates-filter"
          :label="t('dates.show.label')"
          :tabs="tabs"
          :model-value="filter"
          @update:model-value="show"
        />
      </template>
    </ImportantDates>

    <SourceNote :label="t('source.label')" :name="t('source.name')" :url="MORA_PAGE_URL" />
  </PageShell>
</template>
