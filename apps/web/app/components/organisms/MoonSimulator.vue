<template>
  <section class="simulator" aria-labelledby="moon-sim">
    <h2 id="moon-sim" class="title">{{ t('moon.sim.title') }}</h2>

    <FullScreen>
      <div class="stage">
        <MoonSky :sky="sky" :frame="frame" :label="picture" :minimum="degrees(MIN_ALTITUDE, locale)" />
      </div>
      <div class="time" data-guide="moon-time">
        <button
          type="button"
          class="play"
          :aria-label="t(playing ? 'moon.sim.pause' : 'moon.sim.play')"
          @click="playing ? pause() : play()"
        >
          <Icon :name="playing ? 'lucide:pause' : 'lucide:play'" aria-hidden="true" />
        </button>
        <input
          v-model.number="minute"
          type="range"
          min="0"
          :max="last"
          step="1"
          :aria-label="t('moon.sim.time')"
          :aria-valuetext="clock"
          @input="pause"
        />
        <output class="clock">{{ clock }}</output>
      </div>
    </FullScreen>

    <div class="controls">
      <div class="jumps">
        <button
          v-for="jump in jumps"
          :key="jump.id"
          type="button"
          :aria-pressed="Math.round(minute) === jump.minute"
          @click="jumpTo(jump.minute)"
        >
          {{ jump.label }}
        </button>
      </div>
      <DistrictSelector
        :label="t('moon.sim.day')"
        :model-value="String(offset)"
        :options="days"
        @update:model-value="offset = Number($event)"
      />
    </div>

    <!-- The choice of site. -->
    <slot />

    <div class="now">
      <figure class="shape">
        <CrescentShape :label="t('moon.sim.shape')" :lit="sky.lit" :tilt="sky.tilt" />
      </figure>
      <MoonFacts class="facts" :facts="facts" />
    </div>
    <p class="note">{{ t('moon.sim.scale') }}</p>
  </section>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — organism: the western sky on a timeline the reader moves.
// Core places the sun and the moon; this only holds which evening and which minute.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MIN_ALTITUDE, formatNumber, formatShortDate, shiftDate, type TimeFormat } from '@wsb/core'
import { eveningAt, skyAt, type SightingSiteId } from '@wsb/core/moon'
import FullScreen from '../atoms/FullScreen.vue'
import CrescentShape from '../atoms/CrescentShape.vue'
import DistrictSelector from '../molecules/DistrictSelector.vue'
import MoonFacts from '../molecules/MoonFacts.vue'
import MoonSky from '../molecules/MoonSky.vue'
import { clockText, degrees, heightText, skyFrame } from '~/utils/moon'

const props = defineProps<{
  site: SightingSiteId
  /** The sighting evening, ISO. */
  evening: string
  timeFormat: TimeFormat
}>()

const { t, locale } = useI18n()
const format = computed(() => ({
  t: (key: string, params?: Record<string, string>) => t(key, params ?? {}),
  locale: locale.value,
  timeFormat: props.timeFormat,
}))

const MINUTE = 60_000
/** Minutes of daylight before sunset, and how far the sky turns in them. */
const LEAD = 30
const LEAD_DEGREES = 7.5
/** Minutes of the evening that pass in one second of play. */
const PACE = 6

/** Days from the sighting evening. */
const offset = ref(0)
const days = computed(() =>
  [-1, 0, 1, 2].map((day) => ({
    value: String(day),
    label: formatShortDate(shiftDate(props.evening, day), locale.value),
  })),
)

const shown = computed(() => eveningAt(props.site, shiftDate(props.evening, offset.value)))
const start = computed(
  () =>
    Math.min(
      shown.value.sunset.getTime() - LEAD * MINUTE,
      shown.value.moonset.getTime() - 15 * MINUTE,
    ),
)
const minuteOf = (at: Date) => Math.round((at.getTime() - start.value) / MINUTE)
/** Until both have set and it is nearly dark. */
const last = computed(
  () => Math.max(minuteOf(shown.value.sunset) + 45, minuteOf(shown.value.moonset) + 10),
)

const minute = ref(minuteOf(shown.value.sunset))
watch(shown, (evening) => {
  pause()
  minute.value = minuteOf(evening.sunset)
})

const at = computed(() => new Date(start.value + minute.value * MINUTE))
const sky = computed(() => skyAt(props.site, at.value))
const frame = computed(() => skyFrame(shown.value.sky, LEAD_DEGREES))
const clock = computed(() => clockText(at.value, format.value))

const jumps = computed(() =>
  (['sunset', 'moonset'] as const)
    .map((id) => ({
      id,
      minute: minuteOf(shown.value[id]),
      label: `${t(`moon.sim.${id}`)} ${clockText(shown.value[id], format.value)}`,
    }))
    .sort((a, b) => a.minute - b.minute),
)
function jumpTo(to: number) {
  pause()
  minute.value = to
}

const facts = computed(() => [
  { id: 'height', label: t('moon.sim.height'), value: heightText(sky.value.moon.altitude, format.value) },
  { id: 'distance', label: t('moon.sim.distance'), value: degrees(sky.value.elongation, locale.value) },
  { id: 'lit', label: t('moon.sim.lit'), value: `${formatNumber(sky.value.lit * 100, locale.value, 1)}%` },
])
const picture = computed(() =>
  t('moon.sim.picture', {
    time: clock.value,
    moon: heightText(sky.value.moon.altitude, format.value),
    sun: heightText(sky.value.sun.altitude, format.value),
    distance: degrees(sky.value.elongation, locale.value),
  }),
)

// --- Play ---

const playing = ref(false)
let request = 0
function play() {
  if (minute.value >= last.value) minute.value = 0
  playing.value = true
  let before = performance.now()
  const step = (now: number) => {
    minute.value = Math.min(last.value, minute.value + ((now - before) / 1000) * PACE)
    before = now
    if (minute.value >= last.value) playing.value = false
    else request = requestAnimationFrame(step)
  }
  request = requestAnimationFrame(step)
}
function pause() {
  cancelAnimationFrame(request)
  if (!playing.value) return
  playing.value = false
  minute.value = Math.round(minute.value)
}
onBeforeUnmount(() => cancelAnimationFrame(request))
</script>

<style scoped>
.simulator,
.controls {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.title {
  margin: 0;
  font-size: var(--text-xl);
}
/* As large as fits without cutting the sky. */
.is-full .stage {
  flex: 1;
  min-block-size: 0;
  container-type: size;
  display: grid;
  place-items: center;
}
.is-full .moon-sky {
  inline-size: min(100cqw, 100cqh * 360 / 220);
}
.time {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}
.play {
  flex: none;
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--primary);
  color: var(--primary-fg);
  font-size: var(--text-lg);
  cursor: pointer;
}
input[type='range'] {
  flex: 1;
  min-inline-size: 0;
  block-size: 2.75rem;
  margin: 0;
  accent-color: var(--primary);
  cursor: pointer;
}
.clock {
  flex: none;
  min-inline-size: 3.2rem;
  text-align: end;
  font-size: var(--text-lg);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.jumps {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.jumps button {
  flex: 1 1 auto;
  min-block-size: 2.75rem;
  padding: 0 var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}
.jumps button[aria-pressed='true'] {
  border-color: var(--primary);
  font-weight: 650;
}
/* A column here, so its own growth would stretch its height. */
.controls > .district-selector {
  flex: none;
  block-size: 2.75rem;
}
.now {
  display: grid;
  grid-template-columns: 6rem 1fr;
  gap: var(--space-5);
  align-items: center;
}
.shape {
  margin: 0;
}
.note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--muted);
}
</style>
