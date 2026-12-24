<template>
  <!-- Inside <TresCanvas> only Three nodes are valid, so the rig stands in as
       an empty one; all its work happens in the render loop. -->
  <TresObject3D />
</template>

<script setup lang="ts">
// specs/web/spec.md — the wall's drift: a slow, constant leftward scroll, so
// the backdrop reads as alive without the device-motion permission prompt the
// old tilt needed. A small pool of identical wall copies, laid edge to edge,
// is recycled from the back of the queue to the front as each scrolls out of
// view — the same handful of groups forever, repositioned, never recreated.
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useTres } from '@tresjs/core'
import type { Object3D } from 'three'
import { WALL_SCROLL_SPEED } from '~/utils/background'

const props = defineProps<{
  /** The pooled wall groups to drift, in the order they were spawned. */
  units: (Object3D | null)[]
  /** How wide one wall copy is, in wall units — the spacing between units. */
  unitWidth: number
  /** The visible width at the wall's plane, in wall units, so a unit only
   *  recycles once it has genuinely scrolled out of frame. */
  visibleWidth: number
  reducedMotion?: boolean
  /** Holds the drift: the wall is hidden, or a slide is being dragged. */
  paused?: boolean
}>()

const { invalidate } = useTres()

/** Lay the units edge to edge, centred on the camera. */
function layOut() {
  const count = props.units.length
  props.units.forEach((unit, index) => {
    if (!unit) return
    unit.position.x = (index - (count - 1) / 2) * props.unitWidth
  })
}

let frame = 0
let last = 0

function step(now: number) {
  const delta = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60
  last = now

  const units = props.units
  let maxX = -Infinity
  for (const unit of units) {
    if (!unit) continue
    unit.position.x -= WALL_SCROLL_SPEED * delta
    if (unit.position.x > maxX) maxX = unit.position.x
  }
  // Once a unit's right edge has scrolled fully past the frame's left edge,
  // it is done; send it to the back of the queue instead of destroying it —
  // the pool is the whole point, there is nothing else to recycle.
  const vanishPoint = -props.visibleWidth / 2 - props.unitWidth / 2
  for (const unit of units) {
    if (!unit) continue
    if (unit.position.x < vanishPoint) {
      maxX += props.unitWidth
      unit.position.x = maxX
    }
  }

  invalidate()
  frame = requestAnimationFrame(step)
}

function start() {
  if (frame) return
  last = 0
  frame = requestAnimationFrame(step)
}

function stop() {
  if (!frame) return
  cancelAnimationFrame(frame)
  frame = 0
}

onMounted(() => {
  layOut()
  invalidate()
  if (!props.reducedMotion && !props.paused) start()
})

watch(
  () => props.paused,
  (paused) => {
    if (paused || props.reducedMotion) stop()
    else start()
  },
)

// A rotation or a resize changes how wide a unit is; re-lay the pool out at
// its new spacing immediately, or the units drift apart or overlap until the
// next recycle quietly fixes it.
watch(
  () => [props.unitWidth, props.units.length],
  () => {
    layOut()
    invalidate()
  },
)

onBeforeUnmount(stop)
</script>
