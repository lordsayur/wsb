<template>
  <section class="on-backdrop" :class="`is-${background}`" aria-labelledby="home-dates">
    <div class="month">
      <header>
        <h2 id="home-dates" class="title">{{ title }}</h2>
        <p class="text">{{ t('dates.title') }}</p>
        <p v-if="stale" class="text" role="status">{{ t('state.offline') }}</p>
      </header>

      <div v-if="state === 'loading'" class="skeletons" role="status">
        <span class="visually-hidden">{{ t('state.loading') }}</span>
        <span v-for="n in 3" :key="n" class="skeleton" aria-hidden="true" />
      </div>

      <template v-else-if="state === 'unavailable'">
        <p class="text">{{ t('dates.unavailable') }}</p>
        <button type="button" class="retry" @click="$emit('retry')">
          {{ t('action.retry') }}
        </button>
      </template>

      <p v-else-if="items.length === 0" class="text">{{ t('dates.emptyMonth') }}</p>
      <ul v-else class="rows">
        <ImportantDateRow v-for="item in items" :key="item.key" :item="item" />
      </ul>

      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: page two of the summary slide, this month's
// important dates over the reader's chosen backdrop. The slot holds the link to
// the full list.
import { useI18n } from 'vue-i18n'
import ImportantDateRow from '../molecules/ImportantDateRow.vue'
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'
import type { DateItem } from '~/utils/importantDates'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    /** The month, named for display. */
    title: string
    items?: DateItem[]
    /** Cached dates are on screen and the refresh failed. */
    stale?: boolean
    background?: BackgroundStyle
  }>(),
  { items: () => [], stale: false, background: DEFAULT_BACKGROUND },
)
defineEmits<{ retry: [] }>()

const { t } = useI18n()
</script>

<style scoped>
/* One level in from `on-backdrop`, whose own colours read these names: the
   shared row then takes the backdrop's ink. */
.month {
  --fg: var(--summary-fg);
  --muted: var(--summary-muted);
  --primary: var(--summary-accent);
  --accent-text: var(--summary-accent);
  --danger: var(--summary-strong);
  --border: color-mix(in srgb, var(--summary-fg) 22%, transparent);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  color: var(--fg);
  text-align: start;
}
.title {
  margin: 0;
  /* The longest month and its year stay on one line of a phone. */
  font-size: min(var(--text-display), 9.4vw);
  font-weight: 750;
  line-height: 1.1;
  letter-spacing: -0.025em;
}
.title:lang(ar),
.title:lang(ms-Arab) {
  letter-spacing: 0;
}
.text {
  margin: var(--space-1) 0 0;
  color: var(--muted);
}
.rows {
  margin: 0;
  /* Clear of the page dots at the side. */
  padding: 0;
  padding-inline-end: var(--space-3);
  list-style: none;
}
.rows > * + * {
  border-block-start: 1px solid var(--border);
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
