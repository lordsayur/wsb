<template>
  <svg class="eclipse-disc" viewBox="-2 -1.5 4 3" role="img" :aria-label="label">
    <defs>
      <linearGradient :id="`${id}-sky`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" :stop-color="sky.top" />
        <stop offset="1" :stop-color="sky.low" />
      </linearGradient>
      <clipPath :id="`${id}-disc`"><circle r="1" /></clipPath>
      <!-- What the moon leaves of the sun. -->
      <mask :id="`${id}-left`">
        <circle r="1" fill="#ffffff" />
        <circle :cx="view.cover.x" :cy="-view.cover.y" :r="view.cover.radius" fill="#000000" />
      </mask>
    </defs>
    <rect x="-2" y="-1.5" width="4" height="3" :fill="`url(#${id}-sky)`" />

    <template v-if="up">
      <template v-if="body === 'sun'">
        <circle v-if="total" class="corona" r="1.12" />
        <circle v-if="total" class="gone" :cx="view.cover.x" :cy="-view.cover.y" :r="view.cover.radius" />
        <circle class="sun" r="1" :mask="`url(#${id}-left)`" />
      </template>
      <g v-else :clip-path="`url(#${id}-disc)`">
        <circle class="moon" r="1" />
        <circle class="penumbra" :cx="view.cover.x" :cy="-view.cover.y" :r="view.penumbra ?? 0" />
        <circle class="umbra" :class="{ red: view.covered > 0.97 }" :cx="view.cover.x" :cy="-view.cover.y" :r="view.cover.radius" />
      </g>
    </template>
    <text v-else>{{ t('moon.below') }}</text>
  </svg>
</template>

<script setup lang="ts">
// specs/eclipses/spec.md — molecule: the moon or the sun as it stands over Brunei, up
// being up.
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EclipseBody, LocalView } from '@wsb/core/eclipse'
import { skyColours } from '~/utils/moon'

const props = defineProps<{
  body: EclipseBody
  view: LocalView
  /** The picture in words. */
  label: string
}>()

const { t } = useI18n()
const id = useId()
const up = computed(() => props.view.altitude > 0)
const total = computed(() => props.view.covered >= 0.9999)
/** Night for the moon and under the horizon; the sun's own sky, dusk when it is gone. */
const sky = computed(() =>
  skyColours(props.body === 'sun' && up.value ? (total.value ? -8 : props.view.altitude) : -14),
)
</script>

<style scoped>
.eclipse-disc {
  display: block;
  inline-size: 100%;
  block-size: auto;
  border-radius: var(--radius-lg);
}
/* slop-ok: a picture of the sky, the same in both themes */
.sun {
  fill: #ffe9a8; /* slop-ok: the sky's own colour */
}
.corona {
  fill: #fffbea; /* slop-ok: the sky's own colour */
  fill-opacity: 0.75;
}
.gone {
  fill: #0a1226; /* slop-ok: the sky's own colour */
}
.moon {
  fill: #f1ecdd; /* slop-ok: the sky's own colour */
}
.penumbra {
  fill: #3b3a44; /* slop-ok: the sky's own colour */
  fill-opacity: 0.28;
}
.umbra {
  fill: #2b1712; /* slop-ok: the sky's own colour */
  fill-opacity: 0.92;
}
/* With no bright edge left, the eye takes in the red. */
.umbra.red {
  fill: #a8401f; /* slop-ok: the sky's own colour */
  fill-opacity: 0.85;
}
text {
  fill: #ffffff;
  font-size: 0.26px;
  font-weight: 600;
  text-anchor: middle;
}
</style>
