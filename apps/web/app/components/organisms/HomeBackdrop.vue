<template>
  <div
    ref="rootEl"
    class="home-backdrop"
    :class="{ 'night-unlit': background === 'wall' && nightUnlit }"
    :style="{ '--band-share': `${TEXT_SHARE * 100}%` }"
    aria-hidden="true"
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
          :paused="paused"
        />
      </div>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: what stands behind the home deck. It fills the
// screen, stays put while the slides move over it, and carries no information.
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import SummaryBackdrop from './SummaryBackdrop.vue'
import {
  TEXT_SHARE,
  type BackgroundStyle,
  type PrayerBoundaries,
} from '~/utils/background'

// specs/web/spec.md — the 3D scene is its own chunk: a reader on the aurora (or
// without WebGL) never downloads three.js, and the wall arrives after paint.
const WallScene = defineAsyncComponent(() => import('./WallScene.vue'))

withDefaults(
  defineProps<{
    /** Which decorative backdrop the reader chose. */
    background?: BackgroundStyle
    /** Fixed hour for the wall's light; stories pin it. Absent, the clock. */
    hour?: number
    /** Today's syuruk/asar/maghrib/subuh, the wall's sun and moon boundaries. */
    bounds?: PrayerBoundaries
    /** By night, whether the wall's hanging lamp is lit. */
    nightLightOn?: boolean
    /** Night with the lamp off: the flat bands go dark too. */
    nightUnlit?: boolean
    /** Holds the wall's drift while it is hidden or a slide is dragged. */
    paused?: boolean
  }>(),
  { background: 'wall', nightLightOn: true, nightUnlit: false, paused: false },
)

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
.home-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  pointer-events: none;
}
/* The flat bands go dark with the night light, so light text reads before the
   scene arrives and wherever it never does (Data Saver, reduced motion). */
.home-backdrop.night-unlit > .backdrop {
  filter: brightness(0.42) saturate(0.5);
}
.wall {
  position: absolute;
  inset: 0;
}
</style>
