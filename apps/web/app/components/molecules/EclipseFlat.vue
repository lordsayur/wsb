<template>
  <svg class="eclipse-flat" viewBox="-9 -6 18 12" role="img" :aria-label="label" direction="ltr">
    <g :transform="`translate(${body === 'sun' ? 4.5 : 0} 0)`">
      <circle class="sun" :cx="SUN_BALL[body].x" cy="0" :r="SUN_BALL[body].radius" />
      <polygon class="penumbra" :points="outline('penumbra')" />
      <polygon class="umbra" :points="outline('umbra')" />
      <circle class="earth" r="1" />
      <!-- The night half. -->
      <path class="night" d="M0 -1A1 1 0 0 1 0 1Z" />
      <circle
        v-for="item in others"
        :key="item.at.getTime()"
        class="other"
        :class="{ hit: item.eclipse }"
        :cx="MOON_X[body]"
        :cy="-item.up"
        :r="MOON_RADIUS"
      />
      <circle class="moon" :class="{ pale: depth === 1, dark: depth === 2 }" :cx="MOON_X[body]" :cy="moonY" :r="MOON_RADIUS" />
      <text :x="SUN_BALL[body].x" y="2">{{ names.sun }}</text>
      <text x="0" y="2">{{ names.earth }}</text>
      <text :x="MOON_X[body]" :y="moonY + 1">{{ names.moon }}</text>
    </g>
  </svg>
</template>

<script setup lang="ts">
// specs/eclipses/spec.md — molecule: the same as the 3D scene, flat, for where that cannot
// be drawn and until it is there. From above while the moon passes, from the side for the
// months of a year.
import { computed } from 'vue'
import { MOON_RADIUS, type EclipseBody, type Pass, type Shadow } from '@wsb/core/eclipse'
import { MOON_X, SUN_BALL, moonDepth, shadowTube } from '~/utils/eclipse'

const props = defineProps<{
  body: EclipseBody
  shadow: Shadow
  passes?: Pass[]
  pass?: Pass
  label: string
  names: { sun: string; earth: string; moon: string }
}>()

const moonY = computed(() => (props.pass ? -props.shadow.up : props.shadow.side))
const axisY = computed(() => (props.body === 'sun' ? moonY.value : 0))
const depth = computed(() => (props.body === 'moon' ? moonDepth(props.shadow) : 0))
const others = computed(() => props.passes?.filter((item) => item !== props.pass) ?? [])

function outline(which: 'umbra' | 'penumbra') {
  const points = shadowTube(props.body, props.shadow, which)
  return [
    ...points.map(([x, radius]) => `${x},${axisY.value - radius}`),
    ...[...points].reverse().map(([x, radius]) => `${x},${axisY.value + radius}`),
  ].join(' ')
}
</script>

<style scoped>
/* slop-ok: a picture of space, the same in both themes */
.eclipse-flat {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  background: #16203a; /* slop-ok: space */
}
.sun {
  fill: #ffdf8f; /* slop-ok: the sun */
}
.earth {
  fill: #4f86c6; /* slop-ok: the Earth */
}
.night {
  fill: #0b1526; /* slop-ok: its night */
}
.penumbra {
  fill: #8fa3c4; /* slop-ok: the pale shadow */
  fill-opacity: 0.2;
}
.umbra {
  fill: #000000;
  fill-opacity: 0.65;
}
.moon {
  fill: #e6e3da; /* slop-ok: the moon */
}
.moon.pale {
  fill: #a8a59d; /* slop-ok: in the pale shadow */
}
.moon.dark,
.other.hit {
  fill: #c0552f; /* slop-ok: in the dark one */
}
.other {
  fill: #c9d6ee; /* slop-ok: the other months */
  fill-opacity: 0.5;
}
text {
  fill: #ffffff;
  font-size: 0.62px;
  font-weight: 600;
  text-anchor: middle;
}
</style>
