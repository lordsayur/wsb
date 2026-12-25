<template>
  <TresGroup>
    <!-- The sun or the moon: where it stands and how warm it is follow the
         day's own prayer times. -->
    <TresDirectionalLight
      :color="light.color"
      :intensity="rig.sun * light.intensity"
      :position="light.position"
    />
    <!-- The travelling light: the one whose reflection the eye follows. -->
    <TresPointLight
      ref="lampRef"
      :color="rig.tint"
      :distance="0"
      :decay="2"
    />
  </TresGroup>
</template>

<script setup lang="ts">
// specs/web/spec.md — what the band reflects, and what moves over it: a small
// built-in room of soft light panels (no download), the sun or moon, and one
// light that glides along the band on its own and comes to a finger or a
// mouse. No device-motion permission is involved.
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useTres } from '@tresjs/core'
import {
  BackSide,
  Color,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  type PointLight,
  type WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import { WALL_UNIT, type WallLight } from '~/utils/background'
import type { ThemeMode } from '~/utils/theme'

const props = defineProps<{
  theme: ThemeMode
  light: WallLight
  /** The lit surface's size, in world units: it stands at the screen's foot. */
  viewWidth: number
  viewHeight: number
  /** The mosaic's marble panel, where the light dims over the words: half its
   *  width and the height of its foot, from the middle. Absent on a band. */
  panel?: { half: number; foot: number }
  reducedMotion?: boolean
  /** Holds the light: the band is hidden, or a slide is being dragged. */
  paused?: boolean
}>()

const { scene, renderer, invalidate } = useTres()

const RIGS = {
  band: {
    light: { sun: 0.34, lamp: 2.6, tint: '#fff8ee', room: 0.62, walls: '#a3a19c', panels: '#fffaf2', glow: 6 },
    dark: { sun: 0.3, lamp: 7, tint: '#fff4e2', room: 0.6, walls: '#1a1d22', panels: '#fff6e8', glow: 8 },
  },
  // The mosaic is glazed all over and darker, so it takes a stronger lamp.
  mosaic: {
    light: { sun: 0.5, lamp: 10, tint: '#fff3e2', room: 0.72, walls: '#8a8883', panels: '#fffaf2', glow: 7 },
    dark: { sun: 0.4, lamp: 14, tint: '#ffeccb', room: 0.7, walls: '#2a333c', panels: '#fff0d8', glow: 8 },
  },
} as const
const rig = computed(() => RIGS[props.panel ? 'mosaic' : 'band'][props.theme])

// --- the room ----------------------------------------------------------------

let room: WebGLRenderTarget | null = null

/** Tall windows and a skylight, standing where the band looks: in front of it. */
function buildRoom() {
  const { walls, panels, glow } = rig.value
  const space = new Scene()
  const add = (mesh: Mesh) => space.add(mesh)
  add(new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ color: walls, side: BackSide })))
  const lamp = new MeshBasicMaterial({ color: new Color(panels).multiplyScalar(glow), side: 2 })
  for (const [angle, width, height, y] of [
    [-0.62, 1.1, 9, 0],
    [-0.2, 0.7, 7, 1.5],
    [0.34, 1.4, 9, -0.5],
    [0.95, 1, 8, 1],
    [2.3, 3, 8, 0],
    [-2.2, 3, 8, 0],
  ] as const) {
    const panel = new Mesh(new PlaneGeometry(width, height), lamp)
    panel.position.set(Math.sin(angle) * 10, y, Math.cos(angle) * 10)
    panel.lookAt(0, 0, 0)
    add(panel)
  }
  const sky = new Mesh(new PlaneGeometry(9, 5), lamp)
  sky.position.set(0, 9, 5)
  sky.lookAt(0, 0, 0)
  add(sky)

  const generator = new PMREMGenerator(renderer as WebGLRenderer)
  // Soft panels need no more than this; the default is four times the pixels.
  const next = generator.fromScene(space, 0, 0.1, 100, { size: 128 })
  generator.dispose()
  space.traverse((item) => {
    if (!(item instanceof Mesh)) return
    item.geometry.dispose()
    item.material.dispose()
  })
  scene.value.environment = next.texture
  scene.value.environmentIntensity = rig.value.room
  room?.dispose()
  room = next
  invalidate()
}

// --- the travelling light ----------------------------------------------------

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

const lampRef = shallowRef<PointLight | null>(null)

/** Thirty frames a second is smooth for a light this slow, at half the cost. */
const FRAME = 1000 / 30
/** How long the light stays with a finger after its last move. */
const HOLD = 1800

let frame = 0
let last = 0
let clock = 0
let touch = { x: 0, y: 0, at: -Infinity }
const spot = { x: 0, y: 0 }

/** How far off the band it hangs: closer on a narrow screen, so its pool stays
 *  a pool there. The intensity follows the square, for the same brightness. */
const reach = computed(() => Math.min(0.95, Math.max(0.5, props.viewWidth * 0.26)))

/** Where the light would be by itself: a slow figure along the pattern, which
 *  on the mosaic is the part below its panel. */
function wander(seconds: number) {
  const foot = -props.viewHeight / 2
  const top = props.panel?.foot ?? -foot
  return {
    x: Math.sin(seconds * 0.21) * props.viewWidth * 0.55,
    y: (top + foot) / 2 + (top - foot) * 0.3 * Math.sin(seconds * 0.33 + 0.6),
  }
}

/** How much of the light falls on the words, 0 to 1. */
function overWords() {
  if (!props.panel) return 0
  const above = clamp01((spot.y - props.panel.foot) / 0.35 + 0.5)
  return above * clamp01((props.panel.half - Math.abs(spot.x)) / 0.35 + 0.5)
}

function place() {
  const lamp = lampRef.value
  if (!lamp) return
  lamp.position.set(spot.x, spot.y, reach.value)
  // Over the marble it sinks to an ember, so the words keep their contrast
  // wherever a finger takes it.
  lamp.intensity = rig.value.lamp * reach.value ** 2 * (1 - 0.85 * overWords())
  // The room turns with the light, so gold answers it all along the band and
  // not only under the spot; the sun's side of the sky leads it.
  const turn = (spot.x / Math.max(props.viewWidth, 0.001)) * 1.1 + props.light.position[0] * 0.12
  scene.value.environmentRotation.set(0, turn, 0)
  invalidate()
}

/** The device's own pace: frames arriving later than this mean it cannot keep
 *  up, and swiping matters more than shine. */
const SLOW = 75
let pace = FRAME
let seen = 0
let eased = false
let resting = false

/** First draw fewer pixels; if that is not enough, let the light rest. */
function giveWay() {
  seen = 0
  pace = FRAME
  if (eased) {
    resting = true
    stop()
    return
  }
  eased = true
  ;(renderer as WebGLRenderer).setPixelRatio(1)
}

function step(now: number) {
  frame = requestAnimationFrame(step)
  if (now - last < FRAME - 2) return
  pace += (Math.min(now - last, 400) - pace) * 0.15
  if (++seen > 20 && pace > SLOW) return giveWay()
  const delta = Math.min((now - last) / 1000, 0.1)
  last = now
  clock += delta
  const target = now - touch.at < HOLD ? touch : wander(clock)
  // Quick to a finger, slow to leave it.
  const ease = 1 - Math.exp(-delta * (target === touch ? 7 : 1.3))
  spot.x += (target.x - spot.x) * ease
  spot.y += (target.y - spot.y) * ease
  place()
}

function start() {
  if (frame || resting || props.paused || props.reducedMotion || document.hidden) return
  last = performance.now()
  frame = requestAnimationFrame(step)
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
}

/** The band stands at the foot of the screen and spans it. A finger above it
 *  still leads the light along its top edge. */
function onPointer(event: PointerEvent) {
  const up = (window.innerHeight - event.clientY) * WALL_UNIT
  touch = {
    x: (event.clientX / window.innerWidth - 0.5) * props.viewWidth,
    y: Math.min(up, props.viewHeight) - props.viewHeight / 2,
    at: performance.now(),
  }
}

const onVisibility = () => (document.hidden ? stop() : start())

onMounted(() => {
  Object.assign(spot, wander(0))
  buildRoom()
  place()
  window.addEventListener('pointerdown', onPointer, { passive: true })
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  start()
})

watch(() => props.theme, () => {
  buildRoom()
  place()
})
watch(() => props.paused, (paused) => (paused ? stop() : start()))
watch(() => [props.light, props.viewWidth, props.viewHeight, props.panel], place)

onBeforeUnmount(() => {
  stop()
  window.removeEventListener('pointerdown', onPointer)
  window.removeEventListener('pointermove', onPointer)
  document.removeEventListener('visibilitychange', onVisibility)
  scene.value.environment = null
  room?.dispose()
})
</script>
