<template>
  <svg
    class="moon-sky"
    :class="{ low }"
    preserveAspectRatio="xMidYMax slice"
    :viewBox="`0 0 ${SKY.width} ${SKY.height}`"
    role="img"
    :aria-label="label"
    direction="ltr"
  >
    <defs>
      <linearGradient :id="`${id}-sky`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" :stop-color="colours.top" />
        <stop offset="1" :stop-color="colours.low" />
      </linearGradient>
    </defs>
    <rect :width="SKY.width" :height="SKY.horizon" :fill="`url(#${id}-sky)`" />

    <line class="minimum" x1="0" :x2="SKY.width" :y1="minimumY" :y2="minimumY" />
    <text class="name" x="8" :y="minimumY - 5">{{ minimum }}</text>

    <line class="between" :x1="sun.x" :y1="sun.y" :x2="moon.x" :y2="moon.y" />
    <circle class="sun" :cx="sun.x" :cy="sun.y" r="10" />

    <rect class="ground" :y="SKY.horizon" :width="SKY.width" :height="SKY.height - SKY.horizon" />
    <text v-for="point in compass" :key="point.id" class="name middle" :x="point.x" :y="SKY.height - 8">
      {{ t(`moon.sky.${point.id}`) }}
    </text>

    <!-- Below the horizon only an outline is left, where there is room for one. -->
    <circle v-if="sunDown && sun.y < SKY.height - 30" class="gone" :cx="sun.x" :cy="sun.y" r="10" />
    <template v-if="moonDown">
      <circle v-if="moon.y < SKY.height - 30" class="gone" :cx="moon.x" :cy="moon.y" r="7" />
    </template>
    <g v-else :transform="`translate(${moon.x} ${moon.y})`" data-moon>
      <circle class="dark" r="7" />
      <path class="lit" :d="crescentPath(sky.lit, 7, 1.4)" :transform="`rotate(${sky.tilt})`" />
    </g>

    <text v-if="sun.y - 8 < SKY.horizon" class="name middle" :x="sun.x" :y="sun.y - 15">{{ t('moon.sky.sun') }}</text>
    <text v-if="!moonDown" class="name middle" :x="moon.x" :y="Math.max(12, moon.y - 13)">
      {{ t('moon.sky.moon') }}
    </text>
  </svg>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — molecule: the western sky at one moment, true in
// direction and height. Facing west, north is on the right in every language.
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { MIN_ALTITUDE } from '@wsb/core'
import type { Sky } from '@wsb/core/moon'
import {
  SKY,
  compassIn,
  crescentPath,
  skyColours,
  skyPlace,
  type SkyFrame,
} from '~/utils/moon'

const props = defineProps<{
  sky: Sky
  /** Holds still while the time moves. */
  frame: SkyFrame
  /** The picture in words. */
  label: string
  /** The height the criterion asks for, written out. */
  minimum: string
  /** Only the lower part of the sky, where height is short. */
  low?: boolean
}>()

const { t } = useI18n()
const id = useId()

const sun = computed(() => skyPlace(props.sky.sun, props.frame))
const moon = computed(() => skyPlace(props.sky.moon, props.frame))
const sunDown = computed(() => props.sky.sun.altitude < 0)
const moonDown = computed(() => props.sky.moon.altitude < 0)
const minimumY = computed(() => skyPlace({ altitude: MIN_ALTITUDE, azimuth: 0 }, props.frame).y)
const compass = computed(() => compassIn(props.frame))
const colours = computed(() => skyColours(props.sky.sun.altitude))
</script>

<style scoped>
.moon-sky {
  display: block;
  inline-size: 100%;
  block-size: auto;
  border-radius: var(--radius-lg);
}
/* The width leads; what does not fit is cut off at the top. */
.moon-sky.low {
  aspect-ratio: 360 / 150;
}
/* slop-ok: a picture of the sky, the same in both themes */
.ground {
  fill: #14202b;
}
.sun {
  fill: #ffd98a; /* slop-ok: the sky's own colour */
}
.dark {
  fill: #24304c; /* slop-ok: the sky's own colour */
}
.lit {
  fill: #fffbea; /* slop-ok: the sky's own colour */
}
.minimum,
.between,
.gone {
  fill: none;
  stroke: #ffffff;
  stroke-opacity: 0.75;
}
.minimum {
  stroke-dasharray: 2 5;
}
.between {
  stroke-width: 1.2;
}
.gone {
  stroke-dasharray: 3 3;
}
.name {
  fill: #ffffff;
  stroke: #14202b; /* slop-ok: the sky's own colour */
  stroke-width: 3px;
  stroke-opacity: 0.7;
  paint-order: stroke;
  font-size: 12px;
  font-weight: 600;
}
.middle {
  text-anchor: middle;
}
</style>
