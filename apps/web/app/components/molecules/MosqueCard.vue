<template>
  <article class="card">
    <MosqueAvatar class="photo" :photo="mosque.photo" :avatar="mosque.avatar" />
    <div class="what">
      <NuxtLink :to="mosque.to" class="name">{{ mosque.name }}</NuxtLink>
      <p v-if="!mosque.active"><strong>{{ t('mosques.inactive') }}</strong></p>
      <p v-else-if="mosque.hours">{{ mosque.hours }}</p>
      <p>{{ [mosque.distance, mosque.place].filter(Boolean).join(' · ') }}</p>
    </div>
    <div class="buttons">
      <button type="button" class="close" :aria-label="t('action.close')" @click="$emit('close')">
        <Icon name="lucide:x" aria-hidden="true" />
      </button>
      <FavouriteButton :name="mosque.name" :on="mosque.favourite" @toggle="$emit('favourite')" />
    </div>
  </article>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: the mosque tapped on the map.
import { useI18n } from 'vue-i18n'
import FavouriteButton from '../atoms/FavouriteButton.vue'
import MosqueAvatar from '../atoms/MosqueAvatar.vue'
import type { MosqueItem } from '~/utils/mosques'

defineProps<{ mosque: MosqueItem }>()
defineEmits<{ close: []; favourite: [] }>()

const { t } = useI18n()
</script>

<style scoped>
.card {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--fg);
  box-shadow: var(--elev-1);
}
/* Bigger than beside a name, and with corners. */
.card .photo {
  inline-size: 5rem;
  block-size: 5rem;
  border-radius: var(--radius-md);
}
.buttons {
  align-self: flex-start;
  flex: none;
  display: flex;
  flex-direction: column;
}
.what {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-sm);
}
.name {
  color: var(--accent-text);
  font-size: var(--text-md);
  font-weight: 600;
  text-underline-offset: 0.2em;
  overflow-wrap: anywhere;
}
p {
  margin: 0;
  color: var(--muted);
}
.close {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--muted);
  font-size: var(--text-xl);
  cursor: pointer;
}
</style>
