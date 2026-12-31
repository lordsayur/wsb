<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { MOSQUE_DISTRICTS, type MosqueDistrict } from '@wsb/core'
import GuideButton from '~/components/atoms/GuideButton.vue'
import PageShell from '~/components/atoms/PageShell.vue'
import PageTabs from '~/components/molecules/PageTabs.vue'
import LocateButton from '~/components/molecules/LocateButton.vue'
import SourceNote from '~/components/molecules/SourceNote.vue'
import MosqueList from '~/components/organisms/MosqueList.vue'
import MosqueMap from '~/components/organisms/MosqueMap.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useFavouriteMosques } from '~/composables/useFavouriteMosques'
import { useGuide } from '~/composables/useGuide'
import { useMosques } from '~/composables/useMosques'
import { usePosition } from '~/composables/usePosition'
import { toMosqueList } from '~/utils/mosques'
import { queryValue } from '~/utils/query'

// specs/mosques/spec.md — `/mosques`: every mosque, by name, district or distance, as
// a list or on a map.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { mosques, state, stale, now, format, load } = useMosques()
const { position, state: positionState, locate, forget } = usePosition()
const { favourites, saveFailed, toggle } = useFavouriteMosques()

const query = ref('')
const area = computed<MosqueDistrict | 'all'>({
  get: () => {
    const value = queryValue(route.query.area) as MosqueDistrict
    return MOSQUE_DISTRICTS.includes(value) ? value : 'all'
  },
  set: (value) => show({ area: value === 'all' ? undefined : value }),
})
const view = computed({
  get: () => (queryValue(route.query.view) === 'map' ? 'map' : 'list'),
  set: (value) => show({ view: value === 'map' ? value : undefined }),
})
const views = computed(() => ['list', 'map'].map((id) => ({ id, label: t(`mosques.view.${id}`) })))

/** The choices are in the address, so they can be shared. */
function show(choice: { area?: string; view?: string }) {
  void router.replace({ query: { ...route.query, ...choice } })
}
const items = computed(() =>
  toMosqueList(
    mosques.value,
    { query: query.value, district: area.value, position: position.value, favourites: favourites.value },
    format.value,
    now.value.minutes,
  ),
)

const { start: startGuide } = useGuide('mosques', { ready: () => state.value === 'ready' })

useSeoMeta({ title: () => t('mosques.title'), description: () => t('mosques.intro') })
</script>

<template>
  <PageShell>
    <PageHeader :title="t('mosques.title')" :intro="t('mosques.intro')">
      <template #actions><GuideButton @click="startGuide" /></template>
    </PageHeader>

    <div class="filters" data-guide="mosques-find">
      <label class="field grow">
        <span>{{ t('mosques.search') }}</span>
        <input v-model="query" type="search" autocomplete="off" />
      </label>
      <label class="field">
        <span>{{ t('district.label') }}</span>
        <select v-model="area">
          <option value="all">{{ t('mosques.district.all') }}</option>
          <option v-for="id in MOSQUE_DISTRICTS" :key="id" :value="id">
            {{ t(`mosques.district.${id}`) }}
          </option>
        </select>
      </label>
    </div>
    <LocateButton
      :data-guide="positionState === 'ready' ? undefined : 'mosques-near'"
      :state="positionState"
      stoppable
      @locate="locate"
      @stop="forget"
    />

    <NuxtLink to="/mosques/add" class="add">
      <Icon name="lucide:plus" aria-hidden="true" />
      {{ t('mosques.add.link') }}
    </NuxtLink>

    <PageTabs v-model="view" :label="t('mosques.view.label')" :tabs="views" />

    <p v-if="saveFailed" class="none" role="alert">{{ t('data.error.save') }}</p>
    <template v-if="view === 'map' && state === 'ready'">
      <p v-if="!items.length" class="none" role="status">{{ t('mosques.noMatch') }}</p>
      <MosqueMap :items="items" :position="position" @list="view = 'list'" @favourite="toggle" />
    </template>
    <MosqueList v-else :state="state" :items="items" :stale="stale" @retry="load" @favourite="toggle" />

    <SourceNote
      v-if="view === 'list'"
      :label="t('mosques.positions')"
      name="© OpenStreetMap"
      url="https://www.openstreetmap.org/copyright"
    />
  </PageShell>
</template>

<style scoped>
.add {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  color: var(--accent-text);
  font-weight: 600;
  text-underline-offset: 0.2em;
}
.none {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-sm);
}
.field.grow {
  flex: 1 1 12rem;
}
input,
select {
  inline-size: 100%;
  block-size: 2.75rem;
  padding: 0 var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  /* Smaller, and a phone zooms the page in on focus. */
  font-size: 1rem;
}
</style>
