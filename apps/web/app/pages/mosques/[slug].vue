<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { activityOccurrences, distanceKm, isOver } from '@wsb/core'
import PageShell from '~/components/atoms/PageShell.vue'
import MosqueDetails from '~/components/organisms/MosqueDetails.vue'
import PageHeader from '~/components/organisms/PageHeader.vue'
import { useFavouriteMosques } from '~/composables/useFavouriteMosques'
import { useMosques } from '~/composables/useMosques'
import { usePosition } from '~/composables/usePosition'
import { formatDistance, hoursText, placeOf, requestEditorPath, toActivityDays } from '~/utils/mosques'

// specs/mosques/spec.md — `/mosques/<slug>`: one mosque and its next 30 days.
const DAYS = 30

const { t } = useI18n()
const route = useRoute()
const { mosques, activities, state, stale, now, format, prayerMinutes, load } = useMosques()
const { position } = usePosition()
const { favourites, saveFailed, toggle } = useFavouriteMosques()

const mosque = computed(() => mosques.value.find(({ slug }) => slug === route.params.slug))
const shown = computed(() => {
  const found = mosque.value
  if (!found) return null
  return {
    name: found.name,
    favourite: favourites.value.includes(found.id),
    kind: t(`mosques.kind.${found.kind}`),
    place: placeOf(found, format.value),
    distance: position.value && found.position
      ? formatDistance(distanceKm(position.value, found.position), format.value)
      : '',
    active: found.active,
    hours: found.active ? hoursText(found, now.value.minutes, format.value) : '',
    photo: found.photo,
    credit: found.photoCredit,
    askEditor: requestEditorPath(found),
    directions: found.position && { name: found.name, ...found.position },
  }
})
const days = computed(() => {
  if (!mosque.value) return []
  const { date } = now.value
  return toActivityDays(
    activityOccurrences([mosque.value], activities.value, date, DAYS, prayerMinutes).filter(
      (item) => !isOver(item, now.value),
    ),
    date,
    format.value,
  )
})

useSeoMeta({ title: () => mosque.value?.name ?? t('mosques.title') })
</script>

<template>
  <PageShell>
    <PageHeader class="header" :title="mosque?.name ?? t('mosques.title')" />

    <NuxtLink to="/mosques" class="back" :class="{ over: shown?.photo }">
      <Icon name="lucide:chevron-left" class="chevron" aria-hidden="true" />
      {{ t('mosques.all') }}
    </NuxtLink>

    <MosqueDetails v-if="shown" :mosque="shown" :days="days" :stale="stale" :save-failed="saveFailed" @favourite="mosque && toggle(mosque.id)" />
    <p v-else-if="state === 'loading'" role="status">{{ t('state.loading') }}</p>
    <div v-else class="problem">
      <p>{{ t(state === 'ready' ? 'mosques.missing' : 'mosques.unavailable') }}</p>
      <button v-if="state !== 'ready'" type="button" @click="load">{{ t('action.retry') }}</button>
    </div>
  </PageShell>
</template>

<style scoped>
/* The photo is as wide as the screen: it must not show beside the header it scrolls under. */
.header {
  box-shadow:
    calc(-1 * var(--space-5)) 0 var(--bg),
    var(--space-5) 0 var(--bg);
}
.back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-block-size: 2.75rem;
  margin-block: calc(-1 * var(--space-3));
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-text);
  text-decoration: none;
}
/* On the photo's corner; the margin below takes back the room, so the photo starts above it. */
.back.over {
  position: relative;
  z-index: 1;
  margin-block: var(--space-3) calc(-1 * (var(--space-3) + 2.75rem + var(--space-5)));
  margin-inline-start: var(--space-3);
  padding-inline: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--bg);
}
@media (max-width: 34rem) {
  .back.over {
    margin-block-start: calc(var(--space-3) - var(--space-5));
    margin-inline-start: 0;
  }
}
.chevron:dir(rtl) {
  scale: -1 1;
}
.problem {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}
.problem p {
  margin: 0;
}
.problem button {
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  cursor: pointer;
}
</style>
