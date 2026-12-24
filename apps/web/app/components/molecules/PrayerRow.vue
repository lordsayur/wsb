<template>
  <li
    class="prayer-row"
    :class="`is-${state}`"
    :aria-current="state === 'current' ? 'time' : undefined"
  >
    <span class="node" aria-hidden="true" />
    <PrayerNameLabel class="name" :label="label" />
    <span v-if="note" class="note">{{ note }}</span>
    <TimeText class="time" :text="time" />
  </li>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: one stop on Today's timeline, prop-driven. The
// rail runs from node to node; the list trims it at both ends.
import PrayerNameLabel from '../atoms/PrayerNameLabel.vue'
import TimeText from '../atoms/TimeText.vue'

withDefaults(
  defineProps<{
    label: string
    time: string
    state?: 'past' | 'current' | 'next' | 'later'
    /** A short word beside the name, such as "Next". */
    note?: string
  }>(),
  { state: 'later', note: '' },
)
</script>

<style scoped>
.prayer-row {
  --node: 0.6rem;
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-4);
  font-size: var(--text-xl);
  text-align: start;
}
.prayer-row::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: calc(var(--node) / 2 - 1px);
  inline-size: 2px;
  background: var(--border);
}
.prayer-row:first-child::before {
  inset-block-start: 50%;
}
.prayer-row:last-child::before {
  inset-block-end: 50%;
}
.node {
  position: relative;
  flex: none;
  inline-size: var(--node);
  block-size: var(--node);
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--fg) 45%, var(--bg));
  background: var(--bg);
}
.name {
  font-weight: 550;
}
.time {
  margin-inline-start: auto;
}
.note {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-text);
  white-space: nowrap;
}
.is-past .name,
.is-past .time {
  color: var(--muted);
}
.is-past .node {
  border-color: color-mix(in srgb, var(--fg) 45%, var(--bg));
  background: color-mix(in srgb, var(--fg) 45%, var(--bg));
}
.is-next .node {
  border-color: var(--accent-text);
}
.is-next .name,
.is-next .time {
  font-weight: 700;
}
.is-current .node {
  border-color: var(--primary);
  background: var(--primary);
  outline: 4px solid color-mix(in srgb, var(--primary) 25%, var(--bg));
}
.is-current .name,
.is-current .time {
  font-weight: 750;
}
</style>
