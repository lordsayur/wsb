<template>
  <section class="on-backdrop" :class="`is-${background}`" aria-labelledby="home-mosques">
    <div class="body">
      <header :class="{ lead: nearest }">
        <MosqueAvatar v-if="nearest" class="avatar" :photo="nearest.photo" :avatar="nearest.avatar" />
        <div>
          <p v-if="nearest" class="text">
            {{ t(nearest.favourite ? 'mosques.favourite.nearest' : 'mosques.nearest') }}
          </p>
          <h2 id="home-mosques" class="title">
            <NuxtLink v-if="nearest" :to="nearest.to">{{ nearest.name }}</NuxtLink>
            <template v-else>{{ t('mosques.title') }}</template>
          </h2>
          <p class="text">{{ nearest ? `${nearest.distance} · ${nearest.place}` : t('mosques.homeIntro') }}</p>
          <p v-if="nearest?.hours" class="text">{{ nearest.hours }}</p>
          <p v-if="stale" class="text" role="status">{{ t('state.offline') }}</p>
        </div>
      </header>

      <div v-if="state === 'loading'" class="skeletons" role="status">
        <span class="visually-hidden">{{ t('state.loading') }}</span>
        <span v-for="n in 3" :key="n" class="skeleton" aria-hidden="true" />
      </div>

      <template v-else-if="state === 'unavailable'">
        <p class="text">{{ t('mosques.unavailable') }}</p>
        <button type="button" class="retry" @click="$emit('retry')">{{ t('action.retry') }}</button>
      </template>

      <template v-else>
        <template v-if="nearest">
          <DirectionsButton :to="nearest.directions" quiet />
          <ActivityDays v-if="own.length" :days="own" />
          <p v-else class="text">{{ t('mosques.noneHere') }}</p>
        </template>
        <LocateButton v-else :state="position" :away="away" @locate="$emit('locate')" />

        <section v-if="others.length || nearby.length || !nearest" class="others">
          <h3 class="subtitle">
            {{ nearest ? t('mosques.closeBy') : t(withFavourites ? 'mosques.favourite.andDistrict' : 'mosques.inDistrict', { district: districtLabel }) }}
          </h3>
          <ul v-if="nearby.length" class="nearby">
            <li v-for="item in nearby" :key="item.to">
              <NuxtLink :to="item.to">
                <MosqueAvatar :photo="item.photo" :avatar="item.avatar" />
                <span class="name">{{ item.name }}</span>
                <span class="distance">{{ item.distance }}</span>
              </NuxtLink>
            </li>
          </ul>
          <ActivityDays v-if="others.length" :days="others" with-mosque heading="h4" />
          <p v-else-if="!nearest" class="text">{{ t('mosques.noneSoon') }}</p>
        </section>
      </template>

      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the summary's mosque page. The leading mosque
// and what is on there for four days, then the next two and what is on close by; without a position,
// what is on in the reader's district.
import { useI18n } from 'vue-i18n'
import ActivityDays from '../molecules/ActivityDays.vue'
import MosqueAvatar from '../atoms/MosqueAvatar.vue'
import DirectionsButton from '../molecules/DirectionsButton.vue'
import LocateButton from '../molecules/LocateButton.vue'
import type { PositionState } from '~/composables/usePosition'
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'
import type { ActivityDay, Destination } from '~/utils/mosques'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    position: PositionState
    districtLabel: string
    nearest?: {
      name: string
      to: string
      distance: string
      place: string
      /** Empty while they are not known. */
      hours: string
      photo: string
      avatar: string
      /** It leads because the reader starred it. */
      favourite: boolean
      directions: Destination
    } | null
    /** The next nearest ones. */
    nearby?: { name: string; to: string; distance: string; photo: string; avatar: string }[]
    own?: ActivityDay[]
    others?: ActivityDay[]
    /** Some of the others are at favourites, whatever the district. */
    withFavourites?: boolean
    away?: boolean
    /** Cached data is on screen and the refresh failed. */
    stale?: boolean
    background?: BackgroundStyle
  }>(),
  {
    nearest: null,
    nearby: () => [],
    own: () => [],
    others: () => [],
    away: false,
    stale: false,
    background: DEFAULT_BACKGROUND,
  },
)
defineEmits<{ retry: []; locate: [] }>()

const { t } = useI18n()
</script>

<style scoped>
/* One level in from `on-backdrop`, whose own colours read these names: the
   shared parts then take the backdrop's ink. */
.body {
  --fg: var(--summary-fg);
  --muted: var(--summary-muted);
  --primary: var(--summary-accent);
  --accent-text: var(--summary-accent);
  --border: color-mix(in srgb, var(--summary-fg) 22%, transparent);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  /* Clear of the page dots at the side. */
  padding-inline-end: var(--space-3);
  color: var(--fg);
  text-align: start;
}
.title {
  margin: 0;
  font-size: var(--text-2xl);
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.title a {
  color: inherit;
  text-decoration: none;
}
.title a:hover {
  text-decoration: underline;
  text-underline-offset: 0.15em;
}
.title:lang(ar),
.title:lang(ms-Arab) {
  letter-spacing: 0;
}
.subtitle {
  margin: 0;
  font-size: var(--text-lg);
}
.text {
  margin: var(--space-1) 0 0;
  color: var(--muted);
}
.lead {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
}
.lead > div {
  min-inline-size: 0;
}
.lead .avatar {
  inline-size: 4rem;
  block-size: 4rem;
}
.nearby {
  margin: 0;
  padding: 0;
  list-style: none;
}
.nearby a {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding-block: var(--space-2);
  color: inherit;
  text-decoration: none;
}
.nearby .name {
  flex: 1;
  min-inline-size: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.nearby a:hover .name {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.nearby .distance {
  color: var(--muted);
  font-size: var(--text-sm);
  white-space: nowrap;
}
.others {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.retry {
  align-self: flex-start;
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 1px solid var(--summary-muted);
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.skeleton {
  block-size: 3.5rem;
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--summary-fg) 14%, transparent);
}
</style>
