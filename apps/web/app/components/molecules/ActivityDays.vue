<template>
  <div class="days">
    <section v-for="day in days" :key="day.date" class="day">
      <component :is="heading" class="date">
        <time :datetime="day.date">{{ day.title }}</time>
      </component>
      <ul class="rows">
        <li v-for="item in day.items" :key="item.key" class="row" :class="{ pictured: pictured(item) }">
          <span class="time">{{ item.time }}</span>
          <div class="what">
            <p class="title" dir="auto">{{ item.title }}</p>
            <p v-if="withMosque" class="line at">
              <MosqueAvatar :photo="item.mosque.photo" :avatar="item.mosque.avatar" />
              <NuxtLink :to="item.mosque.to" dir="auto">{{ item.mosque.name }}</NuxtLink>
            </p>
            <p v-if="withDetails && item.details" class="line details" dir="auto">{{ item.details }}</p>
            <p v-if="withDetails && item.weekly" class="line">{{ t('mosques.weekly') }}</p>
          </div>
          <ScreenshotZoom
            v-if="pictured(item)"
            :src="item.photo"
            :thumb="item.avatar"
            :alt="item.title"
            :zoom-label="t('mosques.openImage', { title: item.title })"
            :close-label="t('action.close')"
            :zoom-in-label="t('downloads.zoomIn')"
            :zoom-out-label="t('downloads.zoomOut')"
            @failed="failed.add(item.avatar)"
          />
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — molecule: activities in time order, under their days.
// The text is the editor's own, so its direction comes from the text.
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import MosqueAvatar from '../atoms/MosqueAvatar.vue'
import ScreenshotZoom from './ScreenshotZoom.vue'
import type { ActivityDay, ActivityItem } from '~/utils/mosques'

withDefaults(
  defineProps<{
    days: ActivityDay[]
    withMosque?: boolean
    withDetails?: boolean
    heading?: 'h3' | 'h4'
  }>(),
  { heading: 'h3' },
)

const { t } = useI18n()
/** Images that did not load, for example offline; the text says enough without. */
const failed = reactive(new Set<string>())
const pictured = (item: ActivityItem) => !!item.avatar && !failed.has(item.avatar)
</script>

<style scoped>
.days {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.date {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 650;
  color: var(--accent-text);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  gap: var(--space-4);
  padding-block: var(--space-3);
}
.row.pictured {
  grid-template-columns: 6.5rem minmax(0, 1fr) auto;
  align-items: start;
}
.row + .row {
  border-block-start: 1px solid var(--border);
}
.time {
  font-size: var(--text-sm);
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.title,
.line {
  margin: 0;
  overflow-wrap: anywhere;
  /* The text runs its own way but keeps to the page's side. */
  text-align: -webkit-match-parent;
  text-align: match-parent;
}
.title {
  font-weight: 600;
}
.line {
  font-size: var(--text-sm);
  color: var(--muted);
}
.details {
  margin-block-start: var(--space-1);
  white-space: pre-line;
}
.at {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-block-start: var(--space-1);
}
.line a {
  display: inline-block;
  padding-block: var(--space-2);
  color: inherit;
  text-underline-offset: 0.2em;
}
</style>
