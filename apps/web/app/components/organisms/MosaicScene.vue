<template>
  <div class="mosaic-scene" :class="{ ready: shown }" :data-light="light.kind" :data-look="shown?.theme">
    <TresCanvas
      class="mosaic-canvas"
      :antialias="true"
      :dpr="[1, 1.5]"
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
        :panel="panel"
        :reduced-motion="reducedMotion"
        :paused="paused"
      />

      <template v-if="shown">
        <!-- Glazed tesserae with gold strapwork; clearcoat is the glaze. -->
        <TresMesh :geometry="shapes.field" :position="[0, 0, -0.01]">
          <TresMeshPhysicalMaterial
            v-bind="shown.field"
            :roughness="1"
            :metalness="1"
            :clearcoat="1"
            :clearcoat-roughness="0.1"
          />
        </TresMesh>

        <TresMesh :geometry="shapes.frieze">
          <TresMeshPhysicalMaterial
            v-bind="shown.frieze"
            :roughness="1"
            :metalness="1"
            :clearcoat="0.4"
            :clearcoat-roughness="0.12"
          />
        </TresMesh>

        <!-- Honed, not mirror-polished: the words sit here, so its sheen stays
             broad and soft. -->
        <TresMesh :geometry="shapes.panel" :position="[0, 0, 0.002]">
          <TresMeshPhysicalMaterial
            v-bind="shown.marble"
            :roughness="0.5"
            :metalness="0"
            :specular-intensity="shown.theme === 'dark' ? 0.15 : 0.4"
          />
        </TresMesh>

        <!-- The moulding is real geometry, so highlights run along its curve. -->
        <TresMesh v-for="(rail, index) in shapes.rails" :key="index" :geometry="rail">
          <TresMeshStandardMaterial
            :color="GOLD[shown.theme]"
            :roughness="0.2"
            :metalness="1"
          />
        </TresMesh>
      </template>
    </TresCanvas>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the summary's mosaic wall: a marble mihrab panel for the
// words, an air muleh frieze and a field of star tiles around it. The wall
// stands still; only the light on it moves (see PatternLight). Client-only: it
// mounts over the CSS backdrop and renders on demand.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { TresCanvas } from '@tresjs/core'
import { bruneiNow } from '@wsb/core'
import {
  CubicBezierCurve3,
  CurvePath,
  LineCurve3,
  NeutralToneMapping,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  TextureLoader,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Texture,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import PatternLight from './PatternLight.vue'
import {
  DEFAULT_WALL_BOUNDS,
  WALL_CAMERA_Z,
  WALL_UNIT,
  mosaicLayout,
  wallFov,
  wallLight,
  type PrayerBoundaries,
  type WallLight,
} from '~/utils/background'
import type { ThemeMode } from '~/utils/theme'

const props = defineProps<{
  /** The size of the box the canvas fills, in CSS pixels. */
  width: number
  height: number
  /** The app's theme picks the materials: ivory by light, deep teal by dark. */
  theme: ThemeMode
  reducedMotion?: boolean
  /**
   * The hour of day to light the wall for. Stories pass a fixed hour so each
   * run looks the same; absent, Brunei's clock wins.
   */
  hour?: number
  /** Today's syuruk/asar/maghrib/subuh, minutes since Brunei midnight. */
  bounds?: PrayerBoundaries
  /** Holds the light, so the scene costs no frames. */
  paused?: boolean
}>()

const GOLD: Record<ThemeMode, string> = { light: '#ffcf6b', dark: '#ffcb66' }

// --- materials ---------------------------------------------------------------

interface Look {
  theme: ThemeMode
  field: Record<string, Texture>
  frieze: Record<string, Texture>
  marble: Record<string, Texture>
}

const loader = new TextureLoader()
const loaded = new Map<string, Promise<Texture>>()

/** One texture, fetched once however often the theme is switched. */
function texture(name: string, colour = false): Promise<Texture> {
  let pending = loaded.get(name)
  if (!pending) {
    pending = loader.loadAsync(`/mosaic/${name}.webp`).then((map) => {
      map.wrapS = map.wrapT = RepeatWrapping
      map.anisotropy = 4
      if (colour) map.colorSpace = SRGBColorSpace
      return map
    })
    loaded.set(name, pending)
  }
  return pending
}

async function pieces(name: string, theme: ThemeMode) {
  const [map, normalMap, orm] = await Promise.all([
    texture(`${name}-${theme}`, true),
    texture(`${name}-normal`),
    texture(`${name}-orm`),
  ])
  // The glaze follows each tessera's own tilt, so they glint one by one.
  return { map, normalMap, clearcoatNormalMap: normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm }
}

/** What is on the wall now: the old look stays up until the new one is whole. */
const shown = shallowRef<Look | null>(null)
let gone = false

watch(
  () => props.theme,
  async (theme) => {
    try {
      const [field, frieze, map] = await Promise.all([
        pieces('field', theme),
        pieces('frieze', theme),
        texture(`marble-${theme}`, true),
      ])
      if (gone || theme !== props.theme) return
      shown.value = { theme, field, frieze, marble: { map } }
    } catch {
      // Offline before the textures were cached: the CSS wall stays up.
      loaded.clear()
    }
  },
  { immediate: true },
)

// --- geometry ----------------------------------------------------------------

const fov = computed(() => wallFov(props.height))
const layout = computed(() => mosaicLayout(props.width, props.height))
const panel = computed(() => {
  const { left, right, bottom } = layout.value.panel
  return { half: ((right - left) / 2) * WALL_UNIT, foot: (props.height / 2 - bottom) * WALL_UNIT }
})

const shapes = computed(() => {
  const { width, height } = props
  const u = WALL_UNIT
  const wall = layout.value
  const { left, right, spring, apex, bottom } = wall.panel
  const middle = width / 2
  /** CSS pixels from the top left to world units from the centre. */
  const at = (x: number, y: number) => new Vector3((x - middle) * u, (height / 2 - y) * u, 0)

  /** A flat strip whose UVs count repeats of a tile from a chosen origin. */
  const strip = (
    [x0, y0, x1, y1]: [number, number, number, number],
    uv: (x: number, y: number) => [number, number],
  ) => {
    const flat = new PlaneGeometry((x1 - x0) * u, (y1 - y0) * u)
    const centre = at((x0 + x1) / 2, (y0 + y1) / 2)
    flat.translate(centre.x, centre.y, 0)
    const spots = flat.getAttribute('position')
    const uvs = flat.getAttribute('uv')
    for (let i = 0; i < spots.count; i++) {
      uvs.setXY(i, ...uv(spots.getX(i) / u + middle, height / 2 - spots.getY(i) / u))
    }
    return flat
  }

  // The tile holds two stars each way; one sits on the wall's centre line, and
  // a row of them runs through the middle of the foot.
  const foot = (bottom + wall.frieze + height) / 2
  const star = (x: number, y: number): [number, number] => [
    (x - middle) / (wall.star * 2),
    (foot - y) / (wall.star * 2),
  ]
  // Only where it shows: none is laid behind the marble, which on a phone is
  // most of the screen.
  const field = mergeGeometries([
    strip([-8, bottom, width + 8, height + 8], star),
    strip([-8, -8, width + 8, spring], star),
    strip([-8, spring, left, bottom], star),
    strip([right, spring, width + 8, bottom], star),
  ])

  // The vine: along under the panel and, where there is room, up both sides,
  // each side mirrored so the pair grows away from the panel alike.
  const reach = wall.frieze * 4
  const bands = [
    strip([-8, bottom, width + 8, bottom + wall.frieze], (x, y) => [
      (x - middle) / reach + 0.125,
      1 - (y - bottom) / wall.frieze,
    ]),
  ]
  if (wall.sides) {
    bands.push(
      strip([left - wall.frieze, -8, left, bottom], (x, y) => [
        (bottom - y) / reach,
        (x - left + wall.frieze) / wall.frieze,
      ]),
      strip([right, -8, right + wall.frieze, bottom], (x, y) => [
        (bottom - y) / reach,
        (right + wall.frieze - x) / wall.frieze,
      ]),
    )
  }

  // The panel: straight sides, then a low pointed arch.
  const rise = spring - apex
  const half = (right - left) / 2
  const shoulder = apex + rise * 0.22
  const lean = apex + rise * 0.2
  const outline = new Shape()
  const to = (x: number, y: number) => [at(x, y).x, at(x, y).y] as const
  outline.moveTo(...to(left, bottom))
  outline.lineTo(...to(left, spring))
  outline.bezierCurveTo(...to(left, shoulder), ...to(left + half * 0.3, lean), ...to(middle, apex))
  outline.bezierCurveTo(...to(right - half * 0.3, lean), ...to(right, shoulder), ...to(right, spring))
  outline.lineTo(...to(right, bottom))
  outline.closePath()
  const panel = new ShapeGeometry(outline, 48)
  const slab = panel.getAttribute('uv')
  // One slab of marble about as tall as the panel, so its veins never repeat.
  const size = Math.max(right - left, bottom) * u
  for (let i = 0; i < slab.count; i++) {
    slab.setXY(i, slab.getX(i) / size + 0.5, slab.getY(i) / size + 0.4)
  }

  const r = wall.moulding * u
  const tube = (curves: (LineCurve3 | CubicBezierCurve3)[], segments: number) => {
    const path = new CurvePath<Vector3>()
    curves.forEach((curve) => path.add(curve))
    return new TubeGeometry(path as never, segments, r, 14)
  }
  const line = (a: [number, number], b: [number, number]) => new LineCurve3(at(...a), at(...b))
  const rails: BufferGeometry[] = [-1, 1].map((side) => {
    const edge = side < 0 ? left : right
    return tube(
      [
        line([edge, bottom], [edge, spring]),
        new CubicBezierCurve3(
          at(edge, spring),
          at(edge, shoulder),
          at(edge - side * half * 0.3, lean),
          at(middle, apex),
        ),
      ],
      160,
    )
  })
  rails.push(
    tube([line([-20, bottom], [width + 20, bottom])], 1),
    tube([line([-20, bottom + wall.frieze], [width + 20, bottom + wall.frieze])], 1),
  )
  if (wall.sides) {
    for (const x of [left - wall.frieze, right + wall.frieze]) {
      rails.push(tube([line([x, bottom], [x, -20])], 1))
    }
    // The band's inner rail runs on up past the arch, framing its corners.
    for (const x of [left, right]) rails.push(tube([line([x, spring], [x, -20])], 1))
  }

  return { field, frieze: mergeGeometries(bands), panel, rails: [mergeGeometries(rails)] }
})

watch(shapes, (_, old) => {
  for (const shape of [old.field, old.frieze, old.panel, ...old.rails]) shape.dispose()
})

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
.mosaic-scene {
  opacity: 0;
  /* The short delay lets the first lit frame land before it shows. */
  transition: opacity 0.8s var(--ease-out) 0.1s;
  inline-size: 100%;
  block-size: 100%;
}
.mosaic-scene.ready {
  opacity: 1;
}
.mosaic-canvas {
  inline-size: 100%;
  block-size: 100%;
}
</style>
