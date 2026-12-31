<template>
  <p v-if="state === 'loading'" class="note" role="status">{{ t('state.loading') }}</p>
  <div v-else-if="state === 'unavailable'" class="problem">
    <p class="note">{{ t('mosques.unavailable') }}</p>
    <button type="button" @click="$emit('retry')">{{ t('action.retry') }}</button>
  </div>
  <template v-else>
    <p v-if="stale" class="note" role="status">{{ t('state.offline') }}</p>
    <p class="note" role="status">
      {{ items.length ? t('mosques.count', { count: countLabel }) : t('mosques.noMatch') }}
    </p>
    <section v-for="part in parts" :key="part.title">
      <h2 v-if="part.title" class="part">{{ t(part.title) }}</h2>
      <ul class="rows">
        <li v-for="item in part.items" :key="item.id">
          <NuxtLink :to="item.to" class="row">
            <span class="what">
              <span class="name">{{ item.name }}</span>
              <span class="place">
                <strong v-if="!item.active">{{ t('mosques.inactive') }} · </strong>{{ item.place }}
              </span>
            </span>
            <span v-if="item.distance" class="distance">{{ item.distance }}</span>
            <Icon name="lucide:chevron-right" class="chevron" aria-hidden="true" />
          </NuxtLink>
          <FavouriteButton :data-id="item.id" :name="item.name" :on="item.favourite" @toggle="toggle(item.id)" />
        </li>
      </ul>
    </section>
  </template>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the mosques found, each leading to its page.
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '@wsb/core'
import FavouriteButton from '../atoms/FavouriteButton.vue'
import type { MosqueItem } from '~/utils/mosques'

const props = defineProps<{
  state: 'loading' | 'ready' | 'unavailable'
  items: MosqueItem[]
  stale?: boolean
}>()
const emit = defineEmits<{ retry: []; favourite: [id: string] }>()

const { t, locale } = useI18n()
const countLabel = computed(() => formatNumber(props.items.length, locale.value))
/** One part without a heading until there are favourites. */
const parts = computed(() => {
  const liked = props.items.filter((item) => item.favourite)
  const rest = props.items.filter((item) => !item.favourite)
  return [
    { title: 'mosques.favourite.title', items: liked },
    { title: liked.length ? 'mosques.favourite.rest' : '', items: rest },
  ].filter((part) => part.items.length)
})

/** The row moves to the other part; the focus stays with it, the page where it is. */
async function toggle(id: string) {
  emit('favourite', id)
  await nextTick()
  document.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus({ preventScroll: true })
}
</script>

<style scoped>
.note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
.problem {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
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
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows > * + * {
  border-block-start: 1px solid var(--border);
}
.rows > li {
  display: flex;
  align-items: center;
}
.part {
  margin: 0;
  font-size: var(--text-md);
}
section + section {
  margin-block-start: var(--space-3);
}
.row {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding-block: var(--space-4);
  color: var(--fg);
  text-decoration: none;
}
.row:hover .name {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.what {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
}
.name {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.place,
.distance {
  font-size: var(--text-sm);
  color: var(--muted);
}
.distance {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.chevron {
  flex: none;
  color: var(--muted);
}
.chevron:dir(rtl) {
  scale: -1 1;
}
</style>
