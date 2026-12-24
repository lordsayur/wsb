<template>
  <section class="prayer-card" :class="{ soon }">
    <p class="top">
      <span class="label">{{ lead.label }}</span>
      <span v-if="upNext && lead.note" class="lead-note">{{ lead.note }}</span>
    </p>
    <div class="line">
      <p class="name">{{ lead.name }}</p>
      <TimeText class="time" :text="lead.time || pendingTime" />
    </div>
    <span class="bar" aria-hidden="true">
      <span class="fill" :style="{ '--share': share }" />
    </span>
    <p class="next">
      <template v-if="upNext">
        <span class="next-entry">
          {{ upNext.label }} <strong>{{ upNext.name }}</strong>{{ ' ' }}
          <TimeText :text="upNext.time" />
        </span>
        <span class="countdown">{{ upNext.note }}</span>
      </template>
      <span v-else class="countdown">{{ lead.note }}</span>
    </p>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: Today's one strong card. The entry running now,
// with the next one and its countdown under the bar. Before the day's first
// entry the next one leads and there is no second entry.
import { computed } from 'vue'
import TimeText from '../atoms/TimeText.vue'
import type { HomeEntry } from '~/composables/useHomeDeck'

const props = withDefaults(
  defineProps<{
    lead: HomeEntry
    upNext?: HomeEntry | null
    /** Share (0..1) of the running interval already gone, from core. */
    elapsedShare?: number
    /** The next entry is close. */
    soon?: boolean
    pendingTime?: string
  }>(),
  { upNext: null, elapsedShare: 0, soon: false, pendingTime: '--:--' },
)

/** Rounded, so the bar repaints now and then rather than on every tick. */
const share = computed(() => Math.round(props.elapsedShare * 500) / 500)
</script>

<style scoped>
.prayer-card {
  display: flex;
  flex-direction: column;
  padding: var(--space-5) 1.25rem;
  border-radius: var(--radius-xl);
  background: var(--primary);
  color: var(--primary-fg);
}
.prayer-card p {
  margin: 0;
}
.top,
.line,
.next {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 var(--space-4);
}
.top,
.line {
  flex-wrap: wrap;
}
.top {
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
}
.lead-note {
  font-size: var(--text-xs);
}
.lead-note,
.countdown {
  font-variant-numeric: tabular-nums;
}
.name,
.time {
  font-size: var(--text-display);
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.025em;
}
.time {
  flex: none;
  font-weight: 500;
}
.bar {
  position: relative;
  display: block;
  block-size: 4px;
  margin-block: var(--space-3) var(--space-4);
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: color-mix(in srgb, var(--primary-fg) 20%, transparent);
}
.fill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--primary-fg);
  transform: scaleX(var(--share));
  transform-origin: left;
  transition: transform var(--dur-slow) var(--ease-out);
}
.fill:dir(rtl) {
  transform-origin: right;
}
.next {
  flex-wrap: wrap;
  /* Holds its line while loading, so nothing below moves when it arrives. */
  min-block-size: 1.5em;
  font-size: var(--text-md);
  font-weight: 500;
}
.next strong {
  font-weight: 750;
}
.soon .countdown {
  font-weight: 750;
}
</style>
