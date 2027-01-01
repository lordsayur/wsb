<template>
  <svg class="crescent" viewBox="-56 -56 112 112" role="img" :aria-label="label">
    <circle class="disc" r="46" />
    <path class="lit" :d="crescentPath(lit, 46, 1.6)" :transform="`rotate(${tilt})`" />
  </svg>
</template>

<script setup lang="ts">
// specs/moon-sighting/spec.md — atom: the moon as it stands, large enough to see its
// lit edge.
import { crescentPath } from '~/utils/moon'

defineProps<{
  label: string
  /** Share of the disc that is lit, 0..1. */
  lit: number
  /** Where the lit edge points, clockwise from up. */
  tilt: number
}>()
</script>

<style scoped>
.crescent {
  display: block;
  inline-size: 100%;
  block-size: auto;
  border-radius: var(--radius-lg);
  background: #0f1830; /* slop-ok: the night sky, so the lit edge shows in both themes */
}
/* slop-ok: the night sky and the moon, the same in both themes */
.disc {
  fill: #1c2740;
  stroke: #5a688a;
  stroke-width: 0.6;
}
.lit {
  fill: #fdf6df; /* slop-ok: moonlight */
}
</style>
