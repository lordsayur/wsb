<template>
  <article class="details">
    <figure v-if="mosque.photo">
      <img class="photo" :src="mosque.photo" :alt="t('mosques.photoOf', { name: mosque.name })" />
      <figcaption v-if="mosque.credit">
        {{ t('mosques.photoBy') }}
        <a :href="mosque.credit.source" target="_blank" rel="noopener noreferrer"><bdi>{{ mosque.credit.author }}</bdi></a>,
        <a v-if="mosque.credit.licenseUrl" :href="mosque.credit.licenseUrl" target="_blank" rel="noopener noreferrer"><bdi>{{ mosque.credit.license }}</bdi></a>
        <bdi v-else>{{ mosque.credit.license }}</bdi>
      </figcaption>
    </figure>
    <MosquePlaceholder v-else class="none" />

    <dl class="facts">
      <div>
        <dt>{{ t('mosques.type') }}</dt>
        <dd>{{ mosque.kind }}</dd>
      </div>
      <div>
        <dt>{{ t('mosques.location') }}</dt>
        <dd>{{ mosque.place }}</dd>
      </div>
      <div v-if="mosque.hours">
        <dt>{{ t('mosques.hours') }}</dt>
        <dd>{{ mosque.hours }}</dd>
      </div>
      <div v-if="mosque.distance">
        <dt>{{ t('mosques.distance') }}</dt>
        <dd>{{ mosque.distance }}</dd>
      </div>
    </dl>
    <p v-if="!mosque.active" class="inactive">{{ t('mosques.inactiveNow') }}</p>
    <p v-if="!mosque.directions" class="note">{{ t('mosques.noLocation') }}</p>
    <div class="actions">
      <DirectionsButton v-if="mosque.directions" :to="mosque.directions" />
      <FavouriteButton :name="mosque.name" :on="mosque.favourite" labelled @toggle="$emit('favourite')" />
    </div>
    <p v-if="saveFailed" class="note" role="alert">{{ t('data.error.save') }}</p>

    <section v-if="mosque.active" class="activities" aria-labelledby="activities">
      <h2 id="activities">{{ t('mosques.activities') }}</h2>
      <p v-if="stale" class="note" role="status">{{ t('state.offline') }}</p>
      <ActivityDays v-if="days.length" :days="days" with-details />
      <p v-else class="note">{{ t('mosques.noneMonth') }}</p>
    </section>

    <p v-if="mosque.active" class="note ask">
      {{ t('mosques.editor.ask') }}
      <NuxtLink :to="mosque.askEditor">{{ t('mosques.editor.title') }}</NuxtLink>
    </p>
  </article>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: one mosque, where it is and what is on there.
import { useI18n } from 'vue-i18n'
import type { PhotoCredit } from '@wsb/core'
import FavouriteButton from '../atoms/FavouriteButton.vue'
import MosquePlaceholder from '../atoms/MosquePlaceholder.vue'
import ActivityDays from '../molecules/ActivityDays.vue'
import DirectionsButton from '../molecules/DirectionsButton.vue'
import type { ActivityDay, Destination } from '~/utils/mosques'

defineProps<{
  mosque: {
    name: string
    favourite: boolean
    /** One that is not has no hours, no activities and nobody to ask. */
    active: boolean
    kind: string
    place: string
    distance: string
    /** Empty while they are not known. */
    hours: string
    photo: string
    /** Null for a photo of our own. */
    credit: PhotoCredit | null
    /** Null while the position is not known. */
    directions: Destination | null
    /** Where to ask to be its editor. */
    askEditor: string
  }
  days: ActivityDay[]
  stale?: boolean
  /** The device would not keep the favourite. */
  saveFailed?: boolean
}>()
defineEmits<{ favourite: [] }>()

const { t } = useI18n()
</script>

<style scoped>
.details {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.photo {
  inline-size: 100%;
  display: block;
  /* Nearly every photo is 3:2 or 4:3, so this keeps its dome and minaret. */
  aspect-ratio: 4 / 3;
  max-block-size: 60dvh;
  border-radius: var(--radius-lg);
  object-fit: cover;
  background: var(--surface);
}
/* Where the column fills the screen, the photo goes on to its edges (PageShell's padding). */
@media (max-width: 34rem) {
  .photo {
    inline-size: calc(100% + 2 * var(--space-5) + var(--safe-left) + var(--safe-right));
    margin-left: calc(-1 * (var(--space-5) + var(--safe-left)));
    /* Of the two, right to left goes by this one. */
    margin-right: calc(-1 * (var(--space-5) + var(--safe-right)));
    border-radius: 0;
  }
}
figure {
  margin: 0;
}
figcaption {
  margin-block-start: var(--space-2);
  color: var(--muted);
  font-size: var(--text-xs);
}
figcaption a {
  color: inherit;
}
.none {
  aspect-ratio: 16 / 7;
}
.facts {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.facts > div {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  gap: var(--space-4);
}
dt {
  color: var(--muted);
  font-size: var(--text-sm);
  line-height: 1.6;
}
dd {
  margin: 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.activities {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-block-start: var(--space-5);
  border-block-start: 1px solid var(--border);
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
.note {
  margin: 0;
  color: var(--muted);
}
.inactive {
  margin: 0;
  font-weight: 600;
}
.ask {
  padding-block-start: var(--space-3);
  border-block-start: 1px solid var(--border);
  font-size: var(--text-sm);
}
.ask a {
  display: inline-flex;
  align-items: center;
  min-block-size: 2.75rem;
  color: var(--accent-text);
  font-weight: 600;
  text-underline-offset: 0.2em;
}
</style>
