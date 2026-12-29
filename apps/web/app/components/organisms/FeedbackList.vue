<template>
  <div class="submitted">
    <div v-if="state === 'loading'" class="skeletons" role="status">
      <span class="visually-hidden">{{ t('state.loading') }}</span>
      <span v-for="k in 3" :key="k" class="skeleton" aria-hidden="true" />
    </div>

    <div v-else-if="state === 'failed'" role="alert">
      <p>{{ t('feedback.list.failed') }}</p>
      <button type="button" class="retry" @click="emit('retry')">{{ t('action.retry') }}</button>
    </div>

    <p v-else-if="items.length === 0" class="muted">{{ t('feedback.list.empty') }}</p>

    <ul v-else class="items">
      <li v-for="item in items" :key="item.url">
        <a class="item" :href="item.url" target="_blank" rel="noopener noreferrer">
          <span class="what">
            <!-- The sender's own words, in whichever direction they run. -->
            <strong dir="auto">{{ item.title }}</strong>
            <span class="muted">
              {{ t(`feedback.kind.${item.kind}`) }} · {{ dateText(item.createdAt) }}
            </span>
          </span>
          <span class="status">
            <Icon v-if="item.status === 'done'" name="lucide:check" aria-hidden="true" />
            {{ t(`feedback.list.${item.status}`) }}
          </span>
          <span class="visually-hidden">{{ t('feedback.list.onGithub') }}</span>
        </a>
      </li>
    </ul>

    <a v-if="state !== 'loading'" class="all" :href="allHref" target="_blank" rel="noopener noreferrer">
      {{ t('feedback.list.all') }}
      <Icon name="lucide:external-link" aria-hidden="true" />
    </a>
  </div>
</template>

<script setup lang="ts">
// specs/feedback/spec.md — organism: the messages already sent, each a link to
// its issue on GitHub.
import { useI18n } from 'vue-i18n'
import { bruneiNow, formatDate } from '@wsb/core'
import type { FeedbackItem } from '@wsb/data/feedback'

defineProps<{
  state: 'loading' | 'ready' | 'failed'
  items: FeedbackItem[]
  /** The whole list on GitHub. */
  allHref: string
}>()
const emit = defineEmits<{ retry: [] }>()

const { t, locale } = useI18n()
const dateText = (instant: string) =>
  formatDate(bruneiNow(new Date(instant)).date, locale.value)
</script>

<style scoped>
.submitted,
.skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.skeletons .skeleton {
  block-size: 4rem;
}
.submitted p,
.items {
  margin: 0;
}
.items {
  padding: 0;
  list-style: none;
}
.item {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding-block: var(--space-5);
  border-block-end: 1px solid var(--border);
  color: var(--fg);
  text-decoration: none;
}
.item:hover strong {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.what {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.what strong {
  overflow-wrap: anywhere;
}
.muted {
  font-size: var(--text-sm);
  color: var(--muted);
}
.status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-sm);
}
.retry {
  min-block-size: 2.75rem;
  margin-block-start: var(--space-3);
  padding-inline: var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.all {
  align-self: start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: 2.75rem;
  color: var(--accent-text);
  font-weight: 600;
}
</style>
