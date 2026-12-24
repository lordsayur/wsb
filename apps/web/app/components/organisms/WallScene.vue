<template>
  <div
    class="wall-scene"
    :class="{ ready }"
    :data-light="light.kind"
    :data-night-light="isNight ? (isLampOn ? 'on' : 'off') : undefined"
  >
    <TresCanvas
      class="wall-canvas"
      :alpha="true"
      :antialias="true"
      :dpr="[1, 1.75]"
      :clear-alpha="0"
      :tone-mapping="NoToneMapping"
      power-preference="high-performance"
      render-mode="on-demand"
      :shadows="true"
    >
    <TresPerspectiveCamera :args="[WALL_FOV, 1, 0.1, 60]" :position="[0, 0, WALL_CAMERA_Z]" />

    <!-- Ambient floor. By night with the lamp on, this is deliberately low:
         the lamp's own pool of light is what reads, not an evenly lit wall.
         With the lamp off, it carries the moon's own cool cast instead, so
         the wall still reads as lit, just bluish and dim. -->
    <TresAmbientLight
      :color="isNight && !isLampOn ? NIGHT_AMBIENT_COLOR : '#ffffff'"
      :intensity="isNight ? (isLampOn ? 0.16 : 0.4) : 0.9"
    />
    <TresHemisphereLight
      :args="
        isNight && !isLampOn
          ? [NIGHT_HEMISPHERE_SKY, NIGHT_HEMISPHERE_GROUND, 0.3]
          : ['#fff4e3', '#6b4d33', isNight ? 0.08 : 0.55]
      "
    />

    <template v-if="!isNight || !isLampOn">
      <!-- The sun by day, the moon by night with the lamp off — moved by the
           reader's own clock either way. Its position is fixed once computed
           for the moment — nothing sways it any more; swaying it by tilt
           needed a permission prompt on iOS. It casts the rail's shadow; the
           bias keeps the thin trim clean. -->
      <TresDirectionalLight
        :color="light.color"
        :intensity="light.intensity"
        :position="light.position"
        cast-shadow
        :shadow-camera-left="-9"
        :shadow-camera-right="9"
        :shadow-camera-top="5"
        :shadow-camera-bottom="-5"
        :shadow-camera-near="0.5"
        :shadow-camera-far="16"
        :shadow-mapSize-width="1024"
        :shadow-mapSize-height="1024"
        :shadow-bias="-0.0004"
        :shadow-normal-bias="0.0015"
      />
      <!-- A soft fill from below so the tiles keep their colour in shadow;
           cool by night so it doesn't warm the moonlight back up. -->
      <TresDirectionalLight
        :color="isNight ? NIGHT_FILL_COLOR : '#fff6ea'"
        :intensity="0.5"
        :position="[-2.4, -1.8, 3.2]"
      />

      <!-- The glint: the lamp's own arc swings far too wide of the camera's
           axis for its reflection to ever be in frame, so this stands in for
           it — the sun or moon's own reflection off the glaze, close enough
           to the view to be visible. No shadow of its own; it only needs to
           be seen, not cast. -->
      <TresDirectionalLight
        :color="light.color"
        :intensity="isNight ? 0.16 : 0.3"
        :position="GLINT_BASE"
      />
    </template>

    <!-- By night with the lamp on: a single hanging lamp instead of the
         moon. It has a real falloff (distance + decay), unlike a directional
         light, so the pool of light it casts does not reach every corner of
         the frame — and that falloff is itself what catches the glaze's
         shine, so there is no separate glint light here. -->
    <TresPointLight
      v-if="isNight && isLampOn"
      :color="CEILING_LAMP_COLOR"
      :intensity="20"
      :position="CEILING_LAMP_BASE"
      :distance="CEILING_LAMP_DISTANCE"
      :decay="CEILING_LAMP_DECAY"
      cast-shadow
      :shadow-camera-near="0.3"
      :shadow-camera-far="8"
      :shadow-mapSize-width="1024"
      :shadow-mapSize-height="1024"
      :shadow-bias="-0.0004"
      :shadow-normal-bias="0.0015"
    />

    <!-- The pool: a few identical copies of the wall, laid edge to edge and
         drifting left together. WallDrift recycles each one from the back of
         the queue to the front as it scrolls out of frame, so there are only
         ever this many meshes, never more. -->
    <TresObject3D v-for="index in poolSize" :key="index" ref="unitRefs">
      <!-- Top band: matte peach cement; the prayer text sits over this one. A
           little less than fully matte, so it still catches a faint sheen
           from the glint rather than being completely dead to specular
           light. -->
      <TresMesh
        v-if="topMap"
        :position="[0, bands.top.center, 0]"
        :scale="[bands.top.width, bands.top.height, 1]"
        receive-shadow
      >
        <TresPlaneGeometry :args="[1, 1]" />
        <TresMeshStandardMaterial
          :map="topMap"
          :normal-map="topNormalMap"
          :normal-scale="[0.6, 0.6]"
          :roughness-map="topRoughMap"
          :roughness="0.88"
          :metalness="0"
        />
      </TresMesh>

      <!-- Bottom band: glazed ceramic tiles, glossy under the same light. -->
      <TresMesh
        v-if="bottomMap"
        :position="[0, bands.bottom.center, 0]"
        :scale="[bands.bottom.width, bands.bottom.height, 1]"
        receive-shadow
      >
        <TresPlaneGeometry :args="[1, 1]" />
        <TresMeshPhysicalMaterial
          :map="bottomMap"
          :normal-map="bottomNormalMap"
          :roughness-map="bottomRoughMap"
          :roughness="1"
          :metalness="0.1"
          :clearcoat="1"
          :clearcoat-roughness="0.2"
        />
      </TresMesh>

      <!-- The wooden dado rail bridges the cement/tile seam: the front half
           of a squashed cylinder, so it reads as a soft moulding rather than
           a flat board. It stands proud of the wall, so the light catches
           its crown and drops a thin shadow onto the tiles below. -->
      <TresMesh
        v-if="railMap"
        :position="[0, bands.split, -RAIL_BITE]"
        :rotation="[0, 0, -Math.PI / 2]"
        :scale="[1, 1, RAIL_DEPTH / (RAIL_HEIGHT / 2)]"
        cast-shadow
        receive-shadow
      >
        <TresCylinderGeometry
          :args="[
            RAIL_HEIGHT / 2,
            RAIL_HEIGHT / 2,
            bands.width,
            32,
            1,
            true,
            -Math.PI / 2,
            Math.PI,
          ]"
        />
        <TresMeshStandardMaterial
          :map="railMap"
          :normal-map="railNormalMap"
          :normal-scale="[1, 1]"
          :roughness-map="railRoughMap"
          :roughness="0.8"
          :metalness="0"
        />
      </TresMesh>
    </TresObject3D>

    <WallDrift
      :units="unitRefs"
      :unit-width="bands.width"
      :visible-width="viewWidth"
      :reduced-motion="reducedMotion"
      :paused="paused"
    />
    </TresCanvas>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the summary's 3D wall: a peach cement band carrying the
// text over a glazed Islamic tile band, lit by the day's own prayer times,
// drifting slowly to the left from a small pool of recycled copies (see
// WallDrift). Client-only: it mounts after the CSS backdrop has already
// painted, and renders on demand.
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { TresCanvas } from '@tresjs/core'
import { useTexture } from '@tresjs/cientos'
import { bruneiNow } from '@wsb/core'
import {
  MirroredRepeatWrapping,
  NoToneMapping,
  RepeatWrapping,
  SRGBColorSpace,
  type Object3D,
  type Texture,
} from 'three'
import WallDrift from './WallDrift.vue'
import {
  BAND_GRAIN_LENGTH,
  CEILING_LAMP_BASE,
  CEILING_LAMP_COLOR,
  CEILING_LAMP_DECAY,
  CEILING_LAMP_DISTANCE,
  DEFAULT_WALL_BOUNDS,
  GLINT_BASE,
  MIN_WALL_UNITS,
  NIGHT_AMBIENT_COLOR,
  NIGHT_FILL_COLOR,
  NIGHT_HEMISPHERE_GROUND,
  NIGHT_HEMISPHERE_SKY,
  RAIL_BITE,
  RAIL_DEPTH,
  RAIL_HEIGHT,
  TEXT_SHARE,
  WALL_CAMERA_Z,
  WALL_FOV,
  WALL_OVERSCAN,
  railRepeats,
  wallLight,
  type PrayerBoundaries,
  type WallLight,
} from '~/utils/background'

const props = defineProps<{
  /** Width / height of the card the canvas fills. */
  aspect: number
  reducedMotion?: boolean
  /**
   * The hour of day to light the wall for. Stories pass a fixed hour so the
   * morning and night looks are deterministic; absent, the reader's clock
   * (Brunei time, not the browser's) wins.
   */
  hour?: number
  /**
   * Today's syuruk/asar/maghrib/subuh, minutes since Brunei midnight — the
   * actual boundaries the sun and moon's arcs run by. Absent, a sensible
   * default stands in (e.g. before the real times have loaded).
   */
  bounds?: PrayerBoundaries
  /**
   * By night, whether the hanging lamp is lit. Off swaps it for a moonlit
   * ambient and the moon's own reflection, the same way the sun has one by
   * day. Absent, defaults on — has no effect by day.
   */
  nightLightOn?: boolean
  /** Holds the drift, so the scene costs no frames. */
  paused?: boolean
}>()

const isLampOn = computed(() => props.nightLightOn ?? true)

const top = useTexture('/wall/top.webp')
const topNormal = useTexture('/wall/top-normal.webp')
const topRough = useTexture('/wall/top-rough.webp')
const bottom = useTexture('/wall/bottom.webp')
const bottomNormal = useTexture('/wall/bottom-normal.webp')
const bottomRough = useTexture('/wall/bottom-rough.webp')
const rail = useTexture('/wall/rail.webp')
const railNormal = useTexture('/wall/rail-normal.webp')
const railRough = useTexture('/wall/rail-rough.webp')

const topMap = computed(() => (top.state.value as Texture | null) ?? null)
const topNormalMap = computed(
  () => (topNormal.state.value as Texture | null) ?? null,
)
const topRoughMap = computed(
  () => (topRough.state.value as Texture | null) ?? null,
)
const bottomMap = computed(() => (bottom.state.value as Texture | null) ?? null)
const bottomNormalMap = computed(
  () => (bottomNormal.state.value as Texture | null) ?? null,
)
const bottomRoughMap = computed(
  () => (bottomRough.state.value as Texture | null) ?? null,
)
const railMap = computed(() => (rail.state.value as Texture | null) ?? null)
const railNormalMap = computed(
  () => (railNormal.state.value as Texture | null) ?? null,
)
const railRoughMap = computed(
  () => (railRough.state.value as Texture | null) ?? null,
)

// Base-colour maps are sRGB; normal and roughness maps stay linear (the
// loader's default). There is no specular colour map (specs/web/spec.md).
for (const map of [topMap, bottomMap, railMap]) {
  watchEffect(() => {
    if (map.value) map.value.colorSpace = SRGBColorSpace
  })
}

/** The visible height at the wall plane, in world units. */
const viewHeight = 2 * WALL_CAMERA_Z * Math.tan((WALL_FOV * Math.PI) / 360)
/** The true visible width at the wall plane — unlike `bands.width`, this
 *  carries no overscan margin; it is what WallDrift recycles units against. */
const viewWidth = computed(() => viewHeight * Math.max(props.aspect, 0.0001))

const bands = computed(() => {
  const height = viewHeight
  const width = height * Math.max(props.aspect, 0.0001) * WALL_OVERSCAN
  const topEdge = (height * WALL_OVERSCAN) / 2
  const bottomEdge = -topEdge
  const split = height * (0.5 - TEXT_SHARE)
  return {
    width,
    split,
    top: { width, height: topEdge - split, center: (topEdge + split) / 2 },
    bottom: { width, height: split - bottomEdge, center: (split + bottomEdge) / 2 },
  }
})

/** However few wall copies it takes to cover the visible width plus one
 *  spare on each side (so a recycle never pops into view), never fewer than
 *  the minimum. */
const poolSize = computed(() =>
  Math.max(
    MIN_WALL_UNITS,
    Math.ceil(viewWidth.value / Math.max(bands.value.width, 0.0001)) + 2,
  ),
)

/**
 * Tile each band's maps across the wall's width, filling the band's height
 * without stretching: one tile is exactly as wide (in wall units) as it
 * needs to be to show the full texture height at that scale, so whole tiles
 * join without stretching or cropping. The normal and roughness maps share
 * the base map's transform, so a feature and its groove sit on the same
 * pixel. Every pooled copy shows the same tiling, so the join between two
 * copies is just another tile boundary, not a seam.
 */
watchEffect(() => {
  const layout = bands.value
  // The cement is a photo, not an authored-seamless pattern like the tiles
  // are: plain repeat would show its own right edge jarring against its left
  // at every join. Mirrored repeat instead joins a texture against its own
  // reflection, which is seamless by construction whatever the photo itself
  // looks like.
  tileBand(
    topMap.value,
    [topNormalMap.value, topRoughMap.value],
    layout.top.height,
    layout.width,
    true,
  )
  tileBand(
    bottomMap.value,
    [bottomNormalMap.value, bottomRoughMap.value],
    layout.bottom.height,
    layout.width,
  )
})

/**
 * The rail is a long, thin moulding, so its grain repeats along the wall rather
 * than one strip smeared across it. The cylinder's UVs run u around the profile
 * and v along the length, and the tile itself wraps mirror-repeat: its last row
 * is the first row mirrored, so any whole number of repeats joins invisibly.
 */
watchEffect(() => {
  const map = railMap.value
  if (!map) return
  const repeats = railRepeats(bands.value.width)
  for (const texture of [map, railNormalMap.value, railRoughMap.value]) {
    if (!texture) continue
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.repeat.set(1, repeats)
    texture.offset.set(0, 0)
    // The moulding is seen at a shallow angle; anisotropic filtering keeps the
    // grain sharp along its length instead of smearing it.
    texture.anisotropy = 4
  }
})

function tileBand(
  base: Texture | null,
  maps: (Texture | null)[],
  bandHeight: number,
  bandWidth: number,
  mirror = false,
) {
  if (!base) return
  const image = base.image as { width?: number; height?: number } | undefined
  if (!image?.width || !image.height) return
  // A whole number of tiles across the width, close to BAND_GRAIN_LENGTH each
  // — small, so rounding to that whole number barely stretches the pattern
  // (one single tile spanning the near-empty width, as a bare height-matched
  // repeat count would, rounds very coarsely and visibly squashes it).
  const repeatsX = railRepeats(bandWidth, BAND_GRAIN_LENGTH)
  const tileWidth = bandWidth / repeatsX
  const tileHeight = tileWidth / (image.width / image.height)
  const repeatsY = bandHeight / tileHeight
  for (const texture of [base, ...maps]) {
    if (!texture) continue
    // Mirror both ways: the band is taller than one tile on most screens, so a
    // plain vertical repeat put the photo's bottom edge against its own top in
    // a visible horizontal seam.
    texture.wrapS = mirror ? MirroredRepeatWrapping : RepeatWrapping
    texture.wrapT = mirror ? MirroredRepeatWrapping : RepeatWrapping
    texture.repeat.set(repeatsX, repeatsY)
    texture.offset.set(0, 0)
  }
}

/** Recomputed every minute: the sun sets and the hanging lamp takes over.
 *  Brunei's own clock, not the browser's — the prayer times are Brunei-local
 *  regardless of where the reader's device thinks it is. */
const nowMinutes = ref(bruneiNow().minutes)
const light = computed<WallLight>(() =>
  wallLight(
    typeof props.hour === 'number' ? props.hour * 60 : nowMinutes.value,
    props.bounds ?? DEFAULT_WALL_BOUNDS,
  ),
)
/** By night the hanging lamp replaces the moon; the clock decides, not any
 *  app setting. */
const isNight = computed(() => light.value.kind === 'moon')

/** The pooled wall groups; Vue collects this array itself from the v-for's
 *  `ref`, in the same order each one was spawned. */
const unitRefs = ref<(Object3D | null)[]>([])

let clock = 0

onMounted(() => {
  if (typeof props.hour === 'number') return
  clock = window.setInterval(() => (nowMinutes.value = bruneiNow().minutes), 60_000)
})

onBeforeUnmount(() => window.clearInterval(clock))

/** The scene fades over the CSS bands once every band has its base picture. */
const ready = computed(
  () => !!(topMap.value && bottomMap.value && railMap.value),
)
</script>

<style scoped>
.wall-scene {
  opacity: 0;
  /* The short delay lets the first lit frame land before it shows. */
  transition: opacity 0.8s var(--ease-out) 0.1s;
  inline-size: 100%;
  block-size: 100%;
}
.wall-scene.ready {
  opacity: 1;
}
.wall-canvas {
  inline-size: 100%;
  block-size: 100%;
}
</style>
