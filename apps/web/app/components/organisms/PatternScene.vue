<template>
  <div class="pattern-scene" :class="{ ready: shown }" :data-light="light.kind" :data-look="shown?.name">
    <TresCanvas
      class="pattern-canvas"
      :alpha="true"
      :clear-alpha="0"
      :antialias="true"
      :dpr="[1, 2]"
      :tone-mapping="NeutralToneMapping"
      :tone-mapping-exposure="1"
      power-preference="high-performance"
      render-mode="on-demand"
    >
      <TresPerspectiveCamera :args="[fov, 1, 0.1, 60]" :fov="fov" :position="[0, 0, WALL_CAMERA_Z]" />

      <PatternLight
        :theme="shown?.theme ?? theme"
        :light="light"
        :view-width="width * WALL_UNIT"
        :view-height="height * WALL_UNIT"
        :reduced-motion="reducedMotion"
        :paused="paused"
      />

      <!-- Its colour, relief and metal all come from one drawing (see
           scripts/patterns). The star screen is cut out, so the light painted
           behind it shows through its holes. -->
      <TresMesh v-if="shown" :key="shown.name" :geometry="band">
        <!-- Little sheen off stone, plaster and dyed thread, so white stays white
             and black stays black; gold is metal and shines in full. Only the
             zellige is glazed all over. -->
        <TresMeshPhysicalMaterial
          v-bind="shown.maps"
          :specular-intensity="pattern === 'zellij' ? 0.6 : 0.25"
          :roughness="1"
          :metalness="1"
          :transparent="pattern === 'lattice'"
          :emissive="shown.name === 'tenunan-dark' ? CLOTH_GLOW : '#000000'"
        />
      </TresMesh>
    </TresCanvas>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the pattern band at Home's foot, lit for real: the same
// drawing as the flat band under it, in the same place, with its relief and
// metal. The band stands still; only the light moves (see PatternLight).
// Client-only: it mounts over the flat band and renders on demand.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { TresCanvas } from '@tresjs/core'
import { bruneiNow } from '@wsb/core'
import {
  NeutralToneMapping,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from 'three'
import PatternLight from './PatternLight.vue'
import {
  DEFAULT_WALL_BOUNDS,
  WALL_CAMERA_Z,
  WALL_UNIT,
  patternTile,
  wallFov,
  wallLight,
  type PatternStyle,
  type PrayerBoundaries,
  type WallLight,
} from '~/utils/background'
import type { ThemeMode } from '~/utils/theme'

const props = defineProps<{
  /** The size of the band the canvas fills, in CSS pixels. */
  width: number
  height: number
  /** Which design the reader chose. */
  pattern: PatternStyle
  /** The app's theme picks the design's light or dark colours. */
  theme: ThemeMode
  reducedMotion?: boolean
  /**
   * The hour of day to light the band for. Stories pass a fixed hour so each
   * run looks the same; absent, Brunei's clock wins.
   */
  hour?: number
  /** Today's syuruk/asar/maghrib/subuh, minutes since Brunei midnight. */
  bounds?: PrayerBoundaries
  /** Holds the light, so the scene costs no frames. */
  paused?: boolean
}>()

// --- material ----------------------------------------------------------------

/** The renderer sinks near-black tones to black; this keeps the dark cloth's ground at the
 *  grey it is drawn in, the wall's own. slop-ok: matched to the drawing. */
const CLOTH_GLOW = '#34353a'

interface Look {
  name: string
  theme: ThemeMode
  maps: Record<string, Texture>
}

const loader = new TextureLoader()
const loaded = new Map<string, Promise<Texture>>()

/** One texture, fetched once however often the look is switched. */
function texture(name: string, colour = false): Promise<Texture> {
  let pending = loaded.get(name)
  if (!pending) {
    pending = loader.loadAsync(`/patterns/${name}.webp`).then((map) => {
      map.wrapS = RepeatWrapping
      map.anisotropy = 4
      if (colour) map.colorSpace = SRGBColorSpace
      return map
    })
    loaded.set(name, pending)
  }
  return pending
}

const shown = shallowRef<Look | null>(null)
let gone = false

watch(
  () => `${props.pattern}-${props.theme}`,
  async (name) => {
    const { pattern, theme } = props
    // Another design's band must not stand over this one's flat band.
    if (shown.value && !shown.value.name.startsWith(pattern)) shown.value = null
    try {
      const [map, normalMap, orm] = await Promise.all([
        texture(name, true),
        texture(`${pattern}-normal`),
        texture(`${pattern}-orm`),
      ])
      if (gone || name !== `${props.pattern}-${props.theme}`) return
      shown.value = {
        name,
        theme,
        maps: { map, normalMap, roughnessMap: orm, metalnessMap: orm },
      }
    } catch {
      // Offline before the textures were cached: the flat band stays up.
      loaded.clear()
    }
  },
  { immediate: true },
)

// --- geometry ----------------------------------------------------------------

/** One CSS pixel is always WALL_UNIT, so a taller band is not a dimmer one. */
const fov = computed(() => wallFov(props.height))

const band = computed(() => {
  const { width, height } = props
  const tile = patternTile(props.pattern, height)
  const plane = new PlaneGeometry(width * WALL_UNIT, height * WALL_UNIT)
  const uv = plane.getAttribute('uv')
  // A tile stands on the centre line and the first row on the band's top edge,
  // as the flat band's `background-position` has it.
  const across = width / tile.width
  const down = height / tile.height
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - 0.5) * across + 0.5, 1 - (1 - uv.getY(i)) * down)
  }
  return plane
})

watch(band, (_, old) => old.dispose())

// --- time of day -------------------------------------------------------------

/** Brunei's own clock, not the browser's: the prayer times are Brunei-local. */
const nowMinutes = ref(bruneiNow().minutes)
const light = computed<WallLight>(() =>
  wallLight(
    typeof props.hour === 'number' ? props.hour * 60 : nowMinutes.value,
    props.bounds ?? DEFAULT_WALL_BOUNDS,
  ),
)

let clock = 0
onMounted(() => {
  if (typeof props.hour === 'number') return
  clock = window.setInterval(() => (nowMinutes.value = bruneiNow().minutes), 60_000)
})

onBeforeUnmount(() => {
  gone = true
  window.clearInterval(clock)
  for (const pending of loaded.values()) pending.then((map) => map.dispose()).catch(() => {})
})
</script>

<style scoped>
.pattern-scene {
  opacity: 0;
  inline-size: 100%;
  block-size: 100%;
}
.pattern-scene.ready {
  opacity: 1;
  /* The short delay lets the first lit frame land before it shows. */
  transition: opacity 0.8s var(--ease-out) 0.1s;
}
.pattern-canvas {
  inline-size: 100%;
  block-size: 100%;
}
</style>
