<template>
  <div class="dates">
    <div v-if="state === 'loading'" class="skeletons" role="status">
      <span class="visually-hidden">{{ t('state.loading') }}</span>
      <span v-for="n in 6" :key="n" class="skeleton" aria-hidden="true" />
    </div>

    <div v-else-if="state === 'unavailable'" class="unavailable">
      <p class="text">{{ t('dates.unavailable') }}</p>
      <button type="button" class="retry" @click="$emit('retry')">
        {{ t('action.retry') }}
      </button>
    </div>

    <template v-else>
      <p v-if="stale" class="stale" role="status">{{ t('state.offline') }}</p>

      <section v-if="next" class="next" :aria-label="t('dates.next')">
        <p class="next-when">{{ next.when }}</p>
        <h2 class="next-name">{{ next.name }}</h2>
        <p class="next-date">
          <span>{{ next.date }}</span>
          <span>{{ next.hijri }}</span>
        </p>
        <p v-if="next.tentative" class="next-date">{{ next.tentative }}</p>
      </section>

      <slot name="filter" />

      <p v-if="upcoming.length === 0" class="text">{{ t('dates.empty') }}</p>
      <section v-for="group in upcoming" :key="group.month">
        <h2 class="month">{{ group.title }}</h2>
        <ul class="rows">
          <ImportantDateRow v-for="item in group.items" :key="item.key" :item="item" />
        </ul>
      </section>

      <details v-if="earlier.length" class="earlier">
        <summary>{{ t('dates.earlier') }}</summary>
        <section v-for="group in earlier" :key="group.month">
          <h2 class="month">{{ group.title }}</h2>
          <ul class="rows">
            <ImportantDateRow v-for="item in group.items" :key="item.key" :item="item" />
          </ul>
        </section>
      </details>

      <p class="note">{{ t('dates.note') }}</p>
    </template>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: the next important date, then the rest by month.
import { useI18n } from 'vue-i18n'
import ImportantDateRow from '../molecules/ImportantDateRow.vue'
import type { DateMonth, NextDate } from '~/utils/importantDates'

withDefaults(
  defineProps<{
    state: 'loading' | 'ready' | 'unavailable'
    next?: NextDate | null
    upcoming?: DateMonth[]
    earlier?: DateMonth[]
    /** Cached dates are on screen and the refresh failed. */
    stale?: boolean
  }>(),
  { next: null, upcoming: () => [], earlier: () => [], stale: false },
)
defineEmits<{ retry: [] }>()

const { t } = useI18n()
</script>

<style scoped>
.dates {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.next {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-5);
  border: 1px solid var(--primary);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.next-when {
  margin: 0;
  font-weight: 700;
  color: var(--accent-text);
}
.next-name {
  margin: 0;
  font-size: var(--text-2xl);
  line-height: 1.25;
}
.next-date {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: var(--space-4);
  font-size: var(--text-sm);
  color: var(--muted);
}
.month {
  margin: 0;
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--border);
  font-size: var(--text-lg);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows > * + * {
  border-top: 1px solid var(--border);
}
.earlier summary {
  min-height: var(--control-h);
  display: list-item;
  align-content: center;
  cursor: pointer;
  font-weight: 600;
}
.earlier section {
  padding-top: var(--space-4);
}
.text,
.stale,
.note {
  margin: 0;
  color: var(--muted);
}
.stale,
.note {
  font-size: var(--text-sm);
}
.unavailable {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}
.retry {
  font: inherit;
  min-height: var(--control-h);
  padding: 0 var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  cursor: pointer;
}
.skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.skeleton {
  height: 3.5rem;
  border-radius: var(--radius-md);
  background: var(--surface-alt);
}
</style>
