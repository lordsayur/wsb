<template>
  <section class="simulator" aria-labelledby="eclipse-sim">
    <h2 id="eclipse-sim">{{ t('eclipse.sim.title') }}</h2>

    <DistrictSelector :label="t('eclipse.sim.title')" :model-value="mode" :options="modes" @update:model-value="setMode" />

    <FullScreen>
      <div class="stage" data-guide="eclipse-scene">
        <component
          :is="solid ? EclipseScene : EclipseFlat"
          :body="eclipse.body"
          :shadow="shadow"
          :view="view"
          :passes="pass && passes"
          :pass="pass"
          :label="picture"
          :names="names"
        />
      </div>
      <DistrictSelector
        v-if="solid && !pass"
        class="views"
        :label="t('eclipse.view.label')"
        :model-value="view"
        :options="views"
        @update:model-value="view = $event as EclipseView"
      />
      <p v-if="solid" class="note small-only">{{ t('eclipse.sim.turn') }}</p>

      <template v-if="pass">
        <p class="small-only">{{ t(`eclipse.why.${eclipse.body}.text`) }}</p>
        <div class="time">
          <input
            v-model.number="index"
            type="range"
            min="0"
            :max="passes.length - 1"
            step="1"
            :aria-label="t('eclipse.why.month')"
            :aria-valuetext="passNow"
          />
        </div>
        <p class="says">{{ passNow }}</p>
      </template>
      <div v-else class="controls" data-guide="eclipse-time">
        <p class="says">{{ says }}</p>
        <div class="time">
          <button
            type="button"
            class="play"
            :aria-label="t(playing ? 'moon.sim.pause' : 'eclipse.sim.play')"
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
      </div>
    </FullScreen>

    <template v-if="!pass">
      <div class="jumps">
        <button
          v-for="jump in jumps"
          :key="jump.id"
          type="button"
          :aria-pressed="Math.round(minute) === minuteOf(jump.at)"
          @click="jumpTo(jump.at)"
        >
          <span>{{ jump.label }}</span>
          <span class="when">{{ jump.time }}</span>
        </button>
      </div>

      <div class="local">
        <h3>{{ t('eclipse.sim.local') }}</h3>
        <EclipseDisc class="disc" :body="eclipse.body" :view="local" :label="localPicture" />
        <MoonFacts :facts="facts" />
      </div>
    </template>
    <p class="note">{{ t('eclipse.sim.scale') }}</p>
  </section>
</template>

<script setup lang="ts">
// specs/eclipses/spec.md — organism: one eclipse on a timeline the reader moves, in 3D
// where the device can, with what Brunei sees of it at the same minute.
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TimeFormat } from '@wsb/core'
import { passesAround, shadowAt, stageAt, viewAt, type Eclipse } from '@wsb/core/eclipse'
import FullScreen from '../atoms/FullScreen.vue'
import DistrictSelector from '../molecules/DistrictSelector.vue'
import EclipseDisc from '../molecules/EclipseDisc.vue'
import EclipseFlat from '../molecules/EclipseFlat.vue'
import MoonFacts from '../molecules/MoonFacts.vue'
import {
  ECLIPSE_VIEWS,
  kindText,
  momentText,
  passText,
  stageText,
  toJumps,
  toViewFacts,
  type EclipseFormat,
  type EclipseView,
} from '~/utils/eclipse'
import { supportsWebGL } from '~/utils/webgl'

// three.js is its own chunk; the flat drawing stands in until it is here.
const EclipseScene = defineAsyncComponent({
  loader: () => import('./EclipseScene.vue'),
  loadingComponent: EclipseFlat,
  errorComponent: EclipseFlat,
  delay: 0,
})

const props = defineProps<{
  eclipse: Eclipse
  timeFormat: TimeFormat
  /** Keeps to the flat drawing; absent, the device decides. */
  flat?: boolean
}>()

const { t, locale } = useI18n()
const format = computed<EclipseFormat>(() => ({
  t: (key, params) => t(key, params ?? {}),
  locale: locale.value,
  timeFormat: props.timeFormat,
}))

const solid = ref(false)
onMounted(() => (solid.value = !props.flat && supportsWebGL()))

const view = ref<EclipseView>('side')
const views = computed(() =>
  ECLIPSE_VIEWS.map((value) => ({ value, label: t(`eclipse.view.${value}`) })),
)
const names = computed(() => ({
  sun: t('moon.sky.sun'),
  earth: t('eclipse.earth'),
  moon: t('moon.sky.moon'),
  brunei: t('eclipse.bruneiName'),
}))

// --- The timeline ---

const MINUTE = 60_000
/** Minutes before it begins and after it ends. */
const LEAD = 10
/** Minutes of the eclipse that pass in one second of play. */
const PACE = 18

/** On a whole minute, so that the clock and the stages' times agree. */
const start = computed(
  () => (Math.round(props.eclipse.stages[0]!.at.getTime() / MINUTE) - LEAD) * MINUTE,
)
const minuteOf = (at: Date) => Math.round((at.getTime() - start.value) / MINUTE)
const last = computed(() => minuteOf(props.eclipse.stages.at(-1)!.at) + LEAD)
const minute = ref(minuteOf(props.eclipse.greatest))
const at = computed(() => new Date(start.value + minute.value * MINUTE))
const clock = computed(() => momentText(at.value, props.eclipse, format.value))
const jumps = computed(() => toJumps(props.eclipse, format.value))
const says = computed(() =>
  stageText(props.eclipse, stageAt(props.eclipse, at.value), at.value, format.value),
)
function jumpTo(to: Date) {
  pause()
  minute.value = minuteOf(to)
}

const local = computed(() => viewAt(props.eclipse.body, at.value))
const facts = computed(() => toViewFacts(local.value, props.eclipse.body, format.value))
const localPicture = computed(() => facts.value.map(({ label, value }) => `${label}: ${value}`).join(', '))

// --- Why not every month ---

const mode = ref('this')
const modes = computed(() => [
  { value: 'this', label: t('eclipse.sim.this') },
  { value: 'why', label: t('eclipse.why.title') },
])
const passes = computed(() => passesAround(props.eclipse))
const index = ref(6)
const pass = computed(() => (mode.value === 'why' ? passes.value[index.value] : undefined))
const passNow = computed(() => (pass.value ? passText(pass.value, props.eclipse.body, format.value) : ''))
function setMode(value: string) {
  pause()
  view.value = 'side'
  // A month that misses says the most.
  index.value = 9
  mode.value = value
}

const shadow = computed(() => shadowAt(props.eclipse.body, pass.value?.at ?? at.value))
const picture = computed(() =>
  pass.value ? passNow.value : `${kindText(props.eclipse, format.value)}, ${clock.value}. ${says.value}`,
)

watch(
  () => props.eclipse,
  (eclipse) => {
    pause()
    minute.value = minuteOf(eclipse.greatest)
    index.value = 6
  },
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
.controls,
.local {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font-size: var(--text-xl);
}
h3 {
  font-size: var(--text-lg);
}
.stage {
  aspect-ratio: 7 / 5;
  /* Dragging on it does not scroll, so some page is always left to scroll by. */
  max-block-size: 65svh;
  inline-size: 100%;
  border-radius: var(--radius-lg);
  overflow: hidden;
}
/* Room for the longest sentence, so that the slider stays under the finger. */
.says {
  min-block-size: 4.5em;
  line-height: 1.5;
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
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.jumps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
  gap: var(--space-3);
}
.jumps button {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-block-size: 3.25rem;
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--fg);
  font: inherit;
  font-size: var(--text-sm);
  text-align: start;
  cursor: pointer;
}
.jumps button[aria-pressed='true'] {
  border-color: var(--primary);
  font-weight: 650;
}
.when {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.simulator > .district-selector,
.views {
  flex: none;
  block-size: 2.75rem;
}
/* All of the screen but what moves it and tells what happens. */
.is-full .stage {
  flex: 1;
  min-block-size: 0;
  max-block-size: none;
  aspect-ratio: auto;
}
.is-full .small-only {
  display: none;
}
.is-full .controls {
  gap: var(--space-2);
}
.is-full .says {
  min-block-size: 3em;
}
@media (max-height: 32rem) {
  .is-full .says {
    min-block-size: 1.5em;
    font-size: var(--text-sm);
  }
  .is-full .views {
    block-size: 2.25rem;
  }
}
.disc {
  max-inline-size: 22rem;
}
.note {
  font-size: var(--text-sm);
  color: var(--muted);
}
</style>
