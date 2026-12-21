<template>
  <article
    class="prayer-row"
    :class="{ current, next }"
    :aria-current="current ? 'true' : undefined"
  >
    <div class="line">
      <span class="who">
        <PrayerNameLabel :label="label" />
        <span v-if="note" class="note" :class="{ soon: noteSoon }">{{
          note
        }}</span>
      </span>
      <TimeText class="time" :text="time" />
    </div>
  </article>
</template>

<script setup lang="ts">
// specs/web/spec.md — molecule: composes atoms, prop-driven. The note sits
// under the name, so it never competes with the time for width: the countdown
// for the next entry, or how long ago this one passed.
import PrayerNameLabel from '../atoms/PrayerNameLabel.vue'
import TimeText from '../atoms/TimeText.vue'

withDefaults(
  defineProps<{
    label: string
    time: string
    current?: boolean
    /** The entry the countdown is running to; a faint tint marks it. */
    next?: boolean
    /** Note under the name. */
    note?: string
    /** Turns the note primary when the next entry is close. */
    noteSoon?: boolean
  }>(),
  { current: false, next: false, note: '', noteSoon: false },
)
</script>

<style scoped>
.prayer-row {
  display: flex;
  align-items: center;
  padding: var(--space-2) var(--space-4);
  /* The divider is a shadow, not a border, so it stays straight whatever the
     row's own corners do. */
  box-shadow: inset 0 -1px 0 var(--border);
  border-inline-start: 3px solid transparent;
  text-align: start;
  transition:
    background var(--dur-base) var(--ease-out),
    border-color var(--dur-base) var(--ease-out);
}
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  inline-size: 100%;
  min-inline-size: 0;
}
.who {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-inline-size: 0;
}
.time {
  flex: none;
  font-size: 1.1em;
}
.note {
  color: var(--muted);
  font-size: 0.55em;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.note.soon {
  color: var(--primary);
}
.prayer-row.next {
  background: var(--surface-alt);
  border-radius: var(--radius-lg);
  box-shadow: none;
}
.prayer-row.current {
  font-weight: 700;
  background: color-mix(in srgb, var(--primary) 18%, transparent);
  border-radius: var(--radius-lg);
  box-shadow: none;
  border-inline-start-color: var(--primary);
}
</style>
