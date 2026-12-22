<template>
  <section
    ref="rootEl"
    class="dashboard"
    :class="{
      'is-wall': background === 'wall',
      'night-unlit': background === 'wall' && nightUnlit,
    }"
    :style="{ '--band-share': `${TEXT_SHARE * 100}%` }"
  >
    <SummaryBackdrop :style="background" />

    <!-- The wall is client-only and sits over the CSS bands above, so the text
         and the day paint first and the scene arrives without blocking them. -->
    <ClientOnly>
      <div
        v-if="background === 'wall' && canRenderWall && !reducedMotion"
        class="wall"
      >
        <WallScene
          :aspect="aspect"
          :reduced-motion="reducedMotion"
          :hour="hour"
          :bounds="bounds"
          :night-light-on="nightLightOn"
        />
      </div>
    </ClientOnly>

    <!-- The card is the whole screen, so it carries the deck's top chrome
         itself: the basmalah, then the page dots just as the other slides.
         Chrome and text share the cement band; the tiles stay a picture. -->
    <div class="band">
      <div class="chrome">
        <BasmalahText class="basmalah" />
        <PageIndicator
          class="pages"
          :label="pagesLabel"
          :pages="pages"
          :model-value="current"
          @update:model-value="emit('select', $event)"
        />
      </div>

      <div class="content">
        <header class="hero">
          <p class="weekday">{{ weekday }}</p>
          <DateDisplay :masihi="dates.masihi" :hijri="dates.hijri" />
          <DayStatus :text="status" :busy="busy" />
          <p v-if="districtLabel" class="district">{{ districtLabel }}</p>
        </header>

        <!-- The next entry is the hero: what the reader is waiting for. -->
        <div class="next" :class="{ soon: nextSoon }">
          <p class="next-label">{{ nextLabel }}</p>
          <p class="next-name">{{ nextName }}</p>
          <p class="next-meta">
            <TimeText class="next-time" :text="nextTime || pendingTime" />
            <span v-if="nextNote" class="next-note">{{ nextNote }}</span>
          </p>
        </div>

        <!-- The running entry, quietly: it carries the passed note while the
             window is open, otherwise when it began. -->
        <p v-if="currentName" class="current" :class="{ soon: nextSoon }">
          <span class="current-dot" aria-hidden="true" />
          <span class="current-label">{{ currentLabel }}</span>
          <span class="current-name">{{ currentName }}</span>
          <span v-if="passedNote" class="current-note">{{ passedNote }}</span>
          <span v-else-if="currentSince" class="current-since">{{ currentSince }}</span>
        </p>

        <!-- specs/web/spec.md — the day strip: the phase-aware entries in time
             order, passed ones filled, the running one marked, the next ringed. -->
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
            :class="`is-${stop.state}`"
            :aria-current="stop.state === 'current' ? 'time' : undefined"
          >
            <span class="stop-dot" aria-hidden="true" />
            <span class="stop-name">{{ stop.label }}</span>
            <TimeText class="stop-time" :text="stop.time || pendingTime" />
            <span v-if="stop.state === 'next'" class="visually-hidden">{{ nextLabel }}</span>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: the summary slide. It always fills the screen:
// the card is the whole viewport, and its own top chrome carries the basmalah
// and the page dots, so the deck's dots are not repeated above it. Over the
// wall, the text rides the top cement band (70%) while the glazed tiles keep
// the bottom (30%). The next entry is the hero, the running one a chip under
// it, and the day strip closes the band. The backdrop is decorative.
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import BasmalahText from '../atoms/BasmalahText.vue'
import DateDisplay from '../molecules/DateDisplay.vue'
import DayStatus from '../molecules/DayStatus.vue'
import PageIndicator from '../molecules/PageIndicator.vue'
import TimeText from '../atoms/TimeText.vue'
import SummaryBackdrop from './SummaryBackdrop.vue'
import {
  TEXT_SHARE,
  type BackgroundStyle,
  type PrayerBoundaries,
} from '~/utils/background'

// specs/web/spec.md — the 3D scene is its own chunk: a reader on the aurora (or
// without WebGL) never downloads three.js, and the wall arrives after paint.
const WallScene = defineAsyncComponent(() => import('./WallScene.vue'))

const props = withDefaults(
  defineProps<{
    weekday: string
    dates: { masihi: string; hijri: string }
    status?: string
    busy?: boolean
    /** The running entry's name; empty before the day's first entry. */
    currentName?: string
    /** The running entry's time, display-ready. */
    currentTime?: string
    /** "since <time>" for the running entry, display-ready. */
    currentSince?: string
    /** The day strip's stops, in time order, display-ready. */
    strip?: { prayer: string; label: string; time: string; state: 'past' | 'current' | 'next' | 'later' }[]
    /** Accessible name for the day strip. */
    stripLabel?: string
    currentLabel: string
    nextLabel: string
    nextName: string
    nextTime: string
    /** Countdown to the next entry. */
    countdown?: string
    /** Elapsed-duration note while the passed-entry window is open. */
    passedNote?: string
    nextSoon?: boolean
    pendingTime?: string
    /** Which decorative backdrop the reader chose. */
    background?: BackgroundStyle
    /** The reader's chosen district, translated for display. */
    districtLabel?: string
    /**
     * Fixed hour of day for the wall's light. Absent, the wall follows the
     * reader's clock; stories pin it so the morning and night looks hold still.
     */
    hour?: number
    /** Today's syuruk/asar/maghrib/subuh, the wall's actual sun/moon
     *  boundaries. Absent, a sensible default stands in. */
    bounds?: PrayerBoundaries
    /** By night, whether the wall's hanging lamp is lit (absent, moonlit
     *  ambient with its own reflection instead). Absent, defaults on. */
    nightLightOn?: boolean
    /** Whether it is currently night with the lamp off — the moonlit look is
     *  dark enough that the text needs its own, lighter colours. */
    nightUnlit?: boolean
    /** The deck's slides, for the dots the card carries at its own top. */
    pages?: { id: string; label: string }[]
    /** Which slide the dots mark as current. */
    current?: string
    /** Accessible name for the dots. */
    pagesLabel: string
  }>(),
  {
    status: '',
    busy: false,
    currentName: '',
    currentTime: '',
    currentSince: '',
    strip: () => [],
    stripLabel: '',
    countdown: '',
    passedNote: '',
    nextSoon: false,
    pendingTime: '--:--',
    background: 'wall',
    nightLightOn: true,
    nightUnlit: false,
    pages: () => [],
    current: 'summary',
  },
)

const emit = defineEmits<{ select: [id: string] }>()

// While the passed-entry window is open, the note sits with the running entry
// and replaces the countdown, so the two never appear at once.
const nextNote = computed(() => (props.passedNote ? '' : props.countdown))

// The strip's joining line is filled up to the running entry (or the last one
// passed), as a share of the distance between the first and last stops.
const stripFill = computed(() => {
  const stops = props.strip
  let reached = -1
  stops.forEach((stop, index) => {
    if (stop.state === 'past' || stop.state === 'current') reached = index
  })
  return stops.length > 1 ? Math.max(0, reached) / (stops.length - 1) : 0
})

// The wall lays its bands out from the card's own aspect, so it must know the
// box before the first frame and whenever it changes.
const rootEl = ref<HTMLElement | null>(null)
const aspect = ref(1)
let observer: ResizeObserver | null = null

function measure() {
  const el = rootEl.value
  if (!el) return
  const { width, height } = el.getBoundingClientRect()
  if (height > 0 && width > 0) aspect.value = width / height
}

// A reader who asks for less motion gets the flat bands and no WebGL at all.
const reducedMotion = ref(false)
let motionQuery: MediaQueryList | null = null

function onMotionChange(event: MediaQueryListEvent) {
  reducedMotion.value = event.matches
}

/** No WebGL means no scene: the CSS bands are the whole backdrop then. */
function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const context =
      canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    return context != null
  } catch {
    return false
  }
}

/** specs/web/spec.md — Data Saver or a slow link keeps the flat bands: the
 *  scene is about 2 MB of three.js and textures nobody asked for there. */
function connectionIsThin(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
    }
  ).connection
  if (!connection) return false
  return (
    connection.saveData === true ||
    ['slow-2g', '2g', '3g'].includes(connection.effectiveType ?? '')
  )
}

const canRenderWall = ref(false)
let idleHandle = 0

/** Mount the scene once the first paint is done, never in its way. */
function whenIdle(task: () => void) {
  if (typeof window.requestIdleCallback === 'function') {
    idleHandle = window.requestIdleCallback(task, { timeout: 2000 })
  } else {
    idleHandle = window.setTimeout(task, 300)
  }
}

onMounted(() => {
  measure()
  if (!connectionIsThin()) {
    whenIdle(() => {
      canRenderWall.value = supportsWebGL()
    })
  }
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    if (rootEl.value) observer.observe(rootEl.value)
  }
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.value = motionQuery.matches
  motionQuery.addEventListener('change', onMotionChange)
})

onBeforeUnmount(() => {
  if (typeof window.cancelIdleCallback === 'function') {
    window.cancelIdleCallback(idleHandle)
  } else {
    window.clearTimeout(idleHandle)
  }
  observer?.disconnect()
  motionQuery?.removeEventListener('change', onMotionChange)
})
</script>

<style scoped>
.dashboard {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  border-radius: 0;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  /* Text tokens: the aurora keeps the theme's own colours. */
  --summary-fg: var(--fg);
  --summary-strong: var(--fg);
  --summary-muted: var(--muted);
  --summary-accent: var(--primary);
  --summary-chip: color-mix(in srgb, var(--surface) 62%, transparent);
  --summary-chip-border: var(--border);
  --summary-shadow: none;
  background:
    radial-gradient(
      130% 110% at 50% -10%,
      color-mix(in srgb, var(--primary) 16%, transparent),
      transparent 62%
    ),
    color-mix(in srgb, var(--surface) 55%, var(--bg));
}

/* Over the light cement, the text turns dark so it stays legible in both
   themes; the accent darkens to keep the "soon" note readable there. */
.dashboard.is-wall {
  --summary-fg: #3a2a1e;
  --summary-strong: #2f2116;
  /* Raised from 62%: the weekday and labels were under 3:1 on the cement. */
  --summary-muted: rgb(47 33 22 / 84%);
  --summary-accent: #8a4413;
  --summary-chip: rgb(255 246 236 / 46%);
  --summary-chip-border: rgb(58 42 30 / 18%);
  --summary-shadow: 0 1px 0 rgb(255 255 255 / 28%);
}

/* The night light off darkens the cement to a bluish moonlit cast; the dark
   text from the lit look would disappear into it, so it turns light instead. */
.dashboard.is-wall.night-unlit {
  --summary-fg: #eef1fb;
  --summary-strong: #ffffff;
  --summary-muted: rgb(238 241 251 / 70%);
  --summary-accent: #a3c1ff;
  --summary-chip: rgb(20 26 46 / 46%);
  --summary-chip-border: rgb(238 241 251 / 18%);
  --summary-shadow: 0 1px 0 rgb(0 0 0 / 28%);
}

/* The 3D wall fills the card, above the CSS bands, below the text. */
.wall {
  position: absolute;
  inset: 0;
  z-index: -1;
}

/* Chrome and text share the card's top band, so the wall's cement keeps them
   both legible; the tiles below are just a picture. */
.band {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
/* The wall's cement band is the top TEXT_SHARE of the card. */
.dashboard.is-wall .band {
  flex: 0 0 var(--band-share);
}

/* The card's own top chrome: the basmalah, then the page dots, matching the
   order the other slides get from the deck. */
.chrome {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding-block-start: calc(clamp(0.75rem, 2.6vh, 1.35rem) + var(--safe-top));
  padding-inline: 1rem;
  color: var(--summary-muted);
  text-shadow: var(--summary-shadow);
}
/* On the wall the dots need the darker accent to read over cement. */
.chrome .pages {
  --dot-color: var(--summary-accent);
}

.content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  /* safe: if the text ever outgrows the band it runs down, never up under the
     page dots. */
  justify-content: safe center;
  gap: clamp(0.75rem, 3vh, 1.7rem);
  padding: clamp(0.5rem, 2vh, 1rem) 1rem clamp(1rem, 3vh, 1.6rem);
  text-align: center;
  color: var(--summary-fg);
  text-shadow: var(--summary-shadow);
}
/* The cement band is the top 70% of the card, so the text keeps its room
   under the chrome and never crosses the rail. */
.dashboard.is-wall .content {
  padding-block-end: 0.75rem;
}

/* The basmalah heads the card, in the chrome block above the dots. */
.basmalah {
  text-align: center;
  color: var(--summary-muted);
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}
.weekday {
  margin: 0;
  font-size: clamp(1.05rem, 3.4vh, 1.35rem);
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--summary-muted);
}

.district {
  margin: 0.15rem 0 0;
  font-size: clamp(0.75rem, 2.2vh, 0.85rem);
  color: var(--summary-muted);
  opacity: 0.85;
}

/* The next entry: the loudest thing on the screen. */
.next {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
}
.next-label {
  margin: 0;
  font-size: clamp(0.62rem, 1.7vh, 0.78rem);
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--summary-muted);
}
.next-name {
  margin: 0;
  font-size: var(--text-hero);
  font-weight: 800;
  line-height: 1.02;
  letter-spacing: -0.02em;
  color: var(--summary-strong);
  text-wrap: balance;
}
.next-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0.4rem 0.7rem;
  margin: 0;
}
.next-time {
  font-size: clamp(1.1rem, 3.6vh, 1.6rem);
  font-weight: 700;
  color: var(--summary-fg);
}
.next-note {
  font-size: clamp(0.9rem, 2.6vh, 1.15rem);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--summary-accent);
  white-space: nowrap;
}
/* The next entry is close: warm the hero up. */
.next.soon .next-name {
  color: var(--summary-accent);
}

/* The running entry: a quiet chip under the hero. */
.current {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.2rem 0.45rem;
  margin: 0;
  padding: 0.4rem 0.95rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--summary-chip-border);
  background: var(--summary-chip);
  font-size: clamp(0.8rem, 2.2vh, 0.95rem);
  color: var(--summary-fg);
}
.current-dot {
  inline-size: 0.45rem;
  block-size: 0.45rem;
  border-radius: 50%;
  background: var(--summary-accent);
}
.current-label {
  font-weight: 600;
  color: var(--summary-muted);
}
.current-name {
  font-weight: 700;
}
.current-since {
  color: var(--summary-muted);
  font-variant-numeric: tabular-nums;
}
.current-note {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--summary-accent);
  white-space: nowrap;
}

/* The day strip: one stop per entry on a line filled up to now. */
.strip {
  --line: color-mix(in srgb, var(--summary-fg) 22%, transparent);
  --dot: 1rem;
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
  inset-block-start: calc(var(--dot) / 2 - 1.5px);
  inset-inline-start: calc(50% / var(--stops));
  block-size: 3px;
  border-radius: var(--radius-sm);
}
.strip::before {
  inset-inline-end: calc(50% / var(--stops));
  background: var(--line);
}
.strip::after {
  inline-size: calc((100% - 100% / var(--stops)) * var(--fill));
  background: var(--summary-muted);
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
  margin-block-end: 0.15rem;
  border-radius: 50%;
  border: 2px solid var(--line);
  background: var(--summary-chip);
}
.stop.is-past .stop-dot {
  border-color: var(--summary-muted);
  background: var(--summary-muted);
}
.stop.is-current .stop-dot {
  border-color: var(--summary-accent);
  background: var(--summary-accent);
}
.stop.is-next .stop-dot {
  border-color: var(--summary-strong);
  background: var(--summary-chip);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--summary-strong) 20%, transparent);
}
.stop-name {
  max-inline-size: 100%;
  font-size: min(0.72rem, 2.8vw);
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
.stop.is-past .stop-name,
.stop.is-past .stop-time {
  opacity: 0.8;
}
.stop.is-current .stop-name,
.stop.is-next .stop-name {
  color: var(--summary-strong);
}
.stop.is-next .stop-name,
.stop.is-next .stop-time {
  font-weight: 800;
  color: var(--summary-strong);
}

/* The aurora keeps a little more air between the blocks. */
.dashboard:not(.is-wall) .content {
  gap: clamp(1rem, 4vh, 2.2rem);
}
.dashboard:not(.is-wall) .next-name {
  font-size: clamp(2.6rem, 11vh, 4.6rem);
}

@media (max-height: 520px) {
  .content {
    gap: 0.6rem;
    padding-block: 0.75rem;
  }
  .next-label,
  .district {
    display: none;
  }
  .next-name {
    font-size: clamp(1.8rem, 10vh, 2.6rem);
  }
}
</style>
