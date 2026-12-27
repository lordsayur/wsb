<template>
  <section
    class="dashboard on-backdrop"
    :class="`is-${background}`"
  >
    <DayHeading
      class="rise"
      :weekday="weekday"
      :dates="dates"
      :place="districtLabel"
      :note="headingNote"
      :status="status"
      :busy="busy"
    />

    <!-- The running entry is the hero: the time the reader is in. -->
    <div class="lead rise">
      <p class="lead-label">{{ lead.label }}</p>
      <Transition name="swap" mode="out-in">
        <p :key="lead.name" class="lead-name">{{ lead.name }}</p>
      </Transition>
      <p class="lead-meta">
        <TimeText class="lead-time" :text="lead.time || pendingTime" />
        <span v-if="lead.note" class="lead-note">{{ lead.note }}</span>
      </p>
    </div>

    <div class="foot rise">
      <!-- The next one, with its countdown, right over the strip. -->
      <p v-if="upNext" class="up-next" :class="{ soon: nextSoon }">
        <span class="up-next-entry">
          {{ upNext.label }} <strong>{{ upNext.name }}</strong>{{ ' ' }}
          <TimeText :text="upNext.time" />
        </span>
        <span class="countdown">{{ upNext.note }}</span>
      </p>

      <!-- specs/web/spec.md — the day strip: the phase-aware entries in time
           order, passed ones filled, the running one strongest, the next ringed. -->
      <ol
        v-if="strip.length"
        class="strip"
        :aria-label="stripLabel"
        :style="{ '--stops': strip.length, '--fill': stripFill }"
      >
        <li
          v-for="stop in strip"
          :key="stop.prayer"
          class="stop"
          :class="[`is-${stop.state}`, { soon: nextSoon && stop.state === 'next' }]"
          :aria-current="stop.state === 'current' ? 'time' : undefined"
        >
          <span class="stop-dot" aria-hidden="true" />
          <span class="stop-name">{{ stop.label }}</span>
          <TimeText class="stop-time" :text="stop.time || pendingTime" />
          <span v-if="stop.state === 'next'" class="visually-hidden">{{ nextLabel }}</span>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: the summary slide. The day heading, the running
// entry as the hero, then the next one and the day strip. The backdrop
// behind it belongs to the deck, so it stays still while this slide moves.
import { computed } from 'vue'
import DayHeading from '../molecules/DayHeading.vue'
import TimeText from '../atoms/TimeText.vue'
import type { HomeEntry } from '~/composables/useHomeDeck'
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'

const props = withDefaults(
  defineProps<{
    weekday: string
    dates: { masihi: string; hijri: string }
    status?: string
    busy?: boolean
    /** The running entry, or the next one before the day's first. */
    lead: HomeEntry
    /** The next entry, unless it is already the lead. */
    upNext?: HomeEntry | null
    /** The day strip's stops, in time order, display-ready. */
    strip?: { prayer: string; label: string; time: string; state: 'past' | 'current' | 'next' | 'later' }[]
    /** Accessible name for the day strip. */
    stripLabel?: string
    /** Share (0..1) of the running interval already elapsed, from core. */
    elapsedShare?: number
    /** Names the next stop for assistive tech. */
    nextLabel: string
    nextSoon?: boolean
    pendingTime?: string
    /** Which decorative backdrop the reader chose. */
    background?: BackgroundStyle
    /** The reader's chosen district, translated for display. */
    districtLabel?: string
    /** A short line beside the district, such as the days left to Ramadan. */
    headingNote?: string
  }>(),
  {
    status: '',
    busy: false,
    upNext: null,
    strip: () => [],
    stripLabel: '',
    elapsedShare: 0,
    nextSoon: false,
    pendingTime: '--:--',
    background: DEFAULT_BACKGROUND,
  },
)

// The strip's joining line is filled up to now: to the running entry, then on
// towards the next one by the share of that interval gone, as a share of the
// distance between the first and last stops. Rounded, so it repaints every few
// seconds at most rather than on each tick.
const stripFill = computed(() => {
  const stops = props.strip
  let reached = -1
  stops.forEach((stop, index) => {
    if (stop.state === 'past' || stop.state === 'current') reached = index
  })
  if (stops.length < 2 || reached < 0) return 0
  const onward = stops[reached + 1]?.state === 'next' ? props.elapsedShare : 0
  return Math.round(((reached + onward) / (stops.length - 1)) * 1000) / 1000
})
</script>

<style scoped>
.dashboard {
  --heading-muted: var(--summary-muted);
  --heading-accent: var(--summary-accent);
  flex: 1;
  min-block-size: 0;
  inline-size: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--space-4);
  color: var(--summary-fg);
  text-align: start;
}
.dashboard p {
  margin: 0;
}
.lead-label {
  font-size: var(--text-md);
  font-weight: 600;
  color: var(--summary-muted);
}
.lead-name {
  margin-inline-start: -0.04em;
  font-size: var(--text-hero);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.045em;
  color: var(--summary-strong);
  text-wrap: balance;
}
/* Arabic script joins its letters and stands taller. */
.lead-name:lang(ar),
.lead-name:lang(ms-Arab) {
  line-height: 1.15;
  letter-spacing: 0;
}
.lead-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-4);
  padding-block-start: var(--space-3);
  font-size: var(--text-2xl);
  letter-spacing: -0.015em;
}
.lead-time {
  font-weight: 700;
}
.lead-note {
  font-size: var(--text-lg);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--summary-accent);
}
.foot {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.up-next {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-4);
  font-size: var(--text-lg);
}
.up-next strong {
  font-weight: 750;
  color: var(--summary-strong);
}
.countdown {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--summary-accent);
}
/* The last fifteen minutes: the whole line takes the accent. */
.up-next.soon,
.up-next.soon strong {
  color: var(--summary-accent);
}
.up-next.soon .countdown {
  font-weight: 800;
}

/* The day strip: one stop per entry on a line filled up to now. */
.strip {
  --line: color-mix(in srgb, var(--summary-fg) 22%, transparent);
  --dot: 0.8rem;
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--stops), minmax(0, 1fr));
  /* Bleed into the content's side padding: eight stops on a 375px phone
     need every pixel to keep "Maghrib" on one line. */
  inline-size: min(100% + 1rem, 40rem);
  margin: 0 -0.5rem;
  padding: 0;
  list-style: none;
}
/* The line runs between the first and last dots' centres. */
.strip::before,
.strip::after {
  content: '';
  position: absolute;
  inset-block-start: calc(var(--dot) / 2 - 1px);
  inset-inline-start: calc(50% / var(--stops));
  block-size: 2px;
  border-radius: var(--radius-sm);
}
.strip::before {
  inset-inline-end: calc(50% / var(--stops));
  background: var(--line);
}
.strip::after {
  inset-inline-end: calc(50% / var(--stops));
  background: var(--summary-muted);
  transform: scaleX(var(--fill));
  transform-origin: left;
  transition: transform var(--dur-slow) var(--ease-out);
}
.strip:dir(rtl)::after {
  transform-origin: right;
}
.stop {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  min-inline-size: 0;
  text-align: center;
}
.stop-dot {
  inline-size: var(--dot);
  block-size: var(--dot);
  margin-block-end: 0.2rem;
  border-radius: 50%;
  /* Quiet stops are small; the running one is full size, the next one ringed. */
  scale: 0.5;
  background: var(--summary-muted);
}
.stop.is-current .stop-dot {
  scale: 1;
  background: var(--summary-accent);
}
.stop.is-next .stop-dot {
  background: var(--summary-strong);
  outline: 3px solid var(--summary-strong);
  outline-offset: 4px;
}
/* The last fifteen minutes: the next stop breathes, the one looping cue. */
.stop.is-next.soon .stop-dot::after {
  content: '';
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border-radius: 50%;
  background: var(--summary-accent);
  animation: soon 2.4s var(--ease-out) infinite;
}
@keyframes soon {
  from {
    transform: scale(0.6);
    opacity: 0.9;
  }
  to {
    transform: scale(4);
    opacity: 0;
  }
}
.stop-name {
  max-inline-size: 100%;
  font-size: min(0.72rem, 2.7vw);
  font-weight: 650;
  line-height: 1.15;
  white-space: nowrap;
  color: var(--summary-muted);
}
.stop-time {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--summary-fg);
}
.stop.is-past .stop-time {
  color: var(--summary-muted);
}
.stop.is-current .stop-name,
.stop.is-next .stop-name {
  color: var(--summary-strong);
}
.stop.is-current .stop-name,
.stop.is-current .stop-time {
  font-weight: 800;
  color: var(--summary-strong);
}

/* A short phone: the strip must clear the band without scrolling. */
@media (max-height: 640px) and (orientation: portrait) {
  .dashboard,
  .foot {
    gap: var(--space-2);
  }
  .lead-name {
    font-size: 3rem;
  }
  .lead-meta {
    padding-block-start: 0;
  }
}
@media (max-height: 600px) and (orientation: portrait) {
  .dashboard,
  .foot {
    gap: var(--space-1);
  }
  .lead-name {
    font-size: 2.4rem;
  }
  /* The date and the countdown may each take a second line here. */
  .dashboard :deep(.day-heading) {
    gap: 0;
  }
}
/* A phone on its side: the heading and the hero share a row over the strip. */
@media (max-height: 520px) {
  .dashboard {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-content: space-between;
    gap: var(--space-2) var(--space-6);
  }
  .foot {
    grid-column: 1 / -1;
    gap: var(--space-2);
  }
  .lead-label,
  .dashboard :deep(.place) {
    display: none;
  }
  .lead-name {
    font-size: 2rem;
  }
}
</style>
