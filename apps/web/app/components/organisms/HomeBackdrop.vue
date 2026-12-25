<template>
  <div
    ref="rootEl"
    class="home-backdrop"
    :style="{ '--band-share': `${TEXT_SHARE * 100}%` }"
    aria-hidden="true"
  >
    <SummaryBackdrop :style="background" />

    <!-- The lit scene is client-only and sits over the flat one above, so the
         words paint first and the scene arrives without blocking them. -->
    <ClientOnly>
      <div
        v-if="background !== 'aurora' && canRender && !reducedMotion"
        class="lit"
        :class="{ whole: background === 'mosaic' }"
      >
        <MosaicScene
          v-if="background === 'mosaic' && box.width"
          :width="box.width"
          :height="box.height"
          :theme="theme"
          :reduced-motion="reducedMotion"
          :hour="hour"
          :bounds="bounds"
          :paused="paused"
        />
        <PatternScene
          v-else-if="background !== 'mosaic' && box.width"
          :pattern="background"
          :width="box.width"
          :height="box.height * (1 - TEXT_SHARE)"
          :theme="theme"
          :reduced-motion="reducedMotion"
          :hour="hour"
          :bounds="bounds"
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
  DEFAULT_BACKGROUND,
  TEXT_SHARE,
  type BackgroundStyle,
  type PrayerBoundaries,
} from '~/utils/background'
import { DEFAULT_MODE, type ThemeMode } from '~/utils/theme'

// specs/web/spec.md — the 3D scene is its own chunk: a reader on the aurora (or
// without WebGL) never downloads three.js, and the light arrives after paint.
const MosaicScene = defineAsyncComponent(() => import('./MosaicScene.vue'))
const PatternScene = defineAsyncComponent(() => import('./PatternScene.vue'))

withDefaults(
  defineProps<{
    /** Which decorative backdrop the reader chose. */
    background?: BackgroundStyle
    /** Fixed hour for the band's light; stories pin it. Absent, the clock. */
    hour?: number
    /** Today's syuruk/asar/maghrib/subuh, the light's sun and moon boundaries. */
    bounds?: PrayerBoundaries
    /** The app's theme: it picks each pattern's light or dark version. */
    theme?: ThemeMode
    /** Holds the band's light while it is hidden or a slide is dragged. */
    paused?: boolean
  }>(),
  { background: DEFAULT_BACKGROUND, theme: DEFAULT_MODE, paused: false },
)

// The band is laid out in the screen's own pixels, so it must know the box
// before the first frame and whenever it changes.
const rootEl = ref<HTMLElement | null>(null)
const box = ref({ width: 0, height: 0 })
let observer: ResizeObserver | null = null

function measure() {
  const el = rootEl.value
  if (!el) return
  const { width, height } = el.getBoundingClientRect()
  if (height > 0 && width > 0) box.value = { width, height }
}

// A reader who asks for less motion gets the flat band and no WebGL at all.
const reducedMotion = ref(false)
let motionQuery: MediaQueryList | null = null

function onMotionChange(event: MediaQueryListEvent) {
  reducedMotion.value = event.matches
}

/** No WebGL means no scene: the flat band is the whole backdrop then. */
function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return canvas.getContext('webgl2') != null
  } catch {
    return false
  }
}

/** specs/web/spec.md — Data Saver or a slow link keeps the flat band: the
 *  scene is more than 1 MB of three.js and textures nobody asked for there. */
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

const canRender = ref(false)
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
      canRender.value = supportsWebGL()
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
.lit {
  position: absolute;
  inset: var(--band-share) 0 0;
}
.lit.whole {
  inset: 0;
}
</style>
