<template>
  <div class="backdrop" :class="`is-${style}`" aria-hidden="true">
    <div v-if="style === 'aurora'" class="aurora">
      <span class="gradient" />
      <span class="orb orb-a" />
      <span class="orb orb-b" />
      <span class="orb orb-c" />
      <span class="pattern" />
    </div>

    <!-- The mosaic is a whole wall, so its flat version is one too. -->
    <template v-else-if="style === 'mosaic'">
      <span class="field" />
      <span class="sides" />
      <span class="frieze" />
      <span class="panel" />
    </template>

    <!-- The drawing itself: it paints on the server and in every browser, and
         the lit band mounts on top of it once the client can render it. -->
    <template v-else>
      <span class="upper" />
      <span class="band" />
    </template>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — the summary's decorative backdrop, chosen in Settings.
// Each pattern is a quiet wall behind the words and a drawn band at the foot.
// The band is the same drawing, at the same size (patternTile in
// background.ts), as the 3D scene over it, so it looks right before that
// arrives and stays right without WebGL.
import { DEFAULT_BACKGROUND, type BackgroundStyle } from '~/utils/background'

withDefaults(
  defineProps<{
    style?: BackgroundStyle
  }>(),
  { style: DEFAULT_BACKGROUND },
)
</script>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}

/* The patterns. Colours are matched to the drawings in public/patterns. */
.upper,
.band {
  position: absolute;
  inset-inline: 0;
}
.upper {
  inset-block: 0 calc(100% - var(--band-share, 70%));
}
.band {
  inset-block: var(--band-share, 70%) 0;
  background: var(--drawing) 50% 0 / auto max(100%, 216px) repeat-x;
}

/* The star screen: stone by day; by night, bronze with a lamp behind it. */
.is-lattice {
  --drawing: url('/patterns/lattice-dark.webp');
  --echo: url('/patterns/lattice-wall-dark.webp');
  background: #35463d;
}
:root[data-theme='light'] .is-lattice {
  --drawing: url('/patterns/lattice-light.webp');
  --echo: url('/patterns/lattice-wall-light.webp');
  background: #eee8dc;
}
.is-lattice .upper {
  background: var(--echo) 50% 100% / 130px auto;
  opacity: 0.32;
  mask-image: linear-gradient(transparent 35%, #000);
}
.is-lattice .band {
  background:
    var(--drawing) 50% 0 / auto max(100%, 216px) repeat-x,
    radial-gradient(120% 130% at 50% 65%, #ffe2a0, #eba33f 38%, #a3611f 80%, #7a4417);
}
:root[data-theme='light'] .is-lattice .band {
  background:
    var(--drawing) 50% 0 / auto max(100%, 216px) repeat-x,
    linear-gradient(#9c9080, #b5a996);
}

/* The woven cloth: a few loose flowers beside the words, the gold at the foot. */
.is-tenunan {
  --drawing: url('/patterns/tenunan-dark.webp');
  --echo: url('/patterns/tenunan-wall-dark.webp');
  background: #2a2b2f;
}
:root[data-theme='light'] .is-tenunan {
  --drawing: url('/patterns/tenunan-light.webp');
  --echo: url('/patterns/tenunan-wall-light.webp');
  background: #f6efdd;
}
.is-tenunan .upper {
  /* One column of whole flowers at the far side, from under the heading, whose
     lines may run the full width: the words stay clear. */
  inset-block: calc(var(--safe-top) + 12.75rem)
    calc(100% - var(--band-share, 70%) + 9rem);
  inset-inline-start: auto;
  inline-size: 65px;
  background: var(--echo) -16px 100% / 130px 100px repeat space;
  opacity: 0.5;
}
/* No room for a whole flower between the heading and the strip. */
@media (max-width: 1015.98px) and (max-height: 640px) {
  .is-tenunan .upper {
    display: none;
  }
}
@media (min-width: 1016px) {
  .is-tenunan .upper {
    inset-block: 0 calc(100% - var(--band-share, 70%) + 1.5rem);
    background-repeat: repeat;
    inline-size: auto;
    inset-inline-start: 0;
    background-position-x: 50%;
    mask-image: linear-gradient(
      90deg,
      #000 calc(50% - 400px),
      transparent 0 calc(50% + 400px),
      #000 0
    );
  }
}

/* The fans, under the ribs of a dome. */
.is-kipas {
  --drawing: url('/patterns/kipas-dark.webp');
  --rib: #a0c8e6;
  background: linear-gradient(#0c1a2a, #142b40 70%);
}
:root[data-theme='light'] .is-kipas {
  --drawing: url('/patterns/kipas-light.webp');
  --rib: #96783f;
  background: linear-gradient(#fff, #f5f1ea 70%);
}
.is-kipas .upper {
  background: var(--rib);
  opacity: 0.12;
  mask: url('/patterns/dome.svg') 50% -30px / max(1600px, 110%) auto no-repeat;
}

/* The zellige: glazed tiles under a wooden rail, plaster above. */
.is-zellij {
  --drawing: url('/patterns/zellij-dark.webp');
  background: #4a3029 url('/patterns/plaster-dark.webp') 50% 0 / cover;
}
:root[data-theme='light'] .is-zellij {
  --drawing: url('/patterns/zellij-light.webp');
  background: #f3c6a0 url('/patterns/plaster-light.webp') 50% 0 / cover;
}

/* The mosaic, flat: its own shapes and average colours, so the swap to
   the 3D scene changes detail and light, never the layout. The star is one
   small inline drawing, so nothing is fetched. */
.is-mosaic {
  --gold: #b98a35;
  --marble: #14424f;
  --ground: #1d5a86;
  --vine: #1a4c92;
  --star: 164px;
  --frieze: 50px;
  --rail: 8px;
  --rise: 96px;
  --apex: 4px;
  --side: max(6px, 50% - 400px);
  background: var(--ground);
}
:root[data-theme='light'] .is-mosaic {
  --gold: #d9a441;
  --marble: #f1e8d6;
  --ground: #a9cfc8;
  --vine: #11685f;
}
.is-mosaic > span {
  position: absolute;
  inset-inline: 0;
}
.field {
  inset-block: 0;
  background-color: var(--gold);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100' fill='none' stroke='%23000' stroke-width='2'%3E%3Cpath d='M50 0-35.4 35.4 0-50 35.4 35.4-50 0 35.4-35.4 0 50-35.4-35.4Z M-16.5 0 0-16.5 16.5 0 0 16.5Z M-11.7-11.7h23.4v23.4h-23.4Z M41.4 50 35.4 35.4 50 41.4 M-41.4 50-35.4 35.4-50 41.4 M41.4-50 35.4-35.4 50-41.4 M-41.4-50-35.4-35.4-50-41.4'/%3E%3C/svg%3E")
    50% calc(85% + 25px) / var(--star) var(--star);
}
.frieze {
  inset-block-start: var(--band-share, 70%);
  block-size: var(--frieze);
  background: var(--vine);
  border-block: var(--rail) solid var(--gold);
  translate: 0 calc(var(--rail) / -2);
}
/* The vine climbs beside the panel where there is room (see mosaicLayout). */
.sides {
  display: none;
  inset-block: 0 calc(100% - var(--band-share, 70%));
  margin-inline: calc(50% - 400px - var(--frieze));
  background: var(--vine);
  border-inline: var(--rail) solid var(--gold);
}
@media (min-width: 1016px) {
  .sides {
    display: block;
  }
}
/* The mihrab: straight sides up to a low arch. */
.is-mosaic > .panel {
  inset: var(--apex) var(--side) calc(100% - var(--band-share, 70%));
  background: var(--marble);
  border: var(--rail) solid var(--gold);
  border-block-end: 0;
  border-radius: 50% 50% 0 0 / var(--rise) var(--rise) 0 0;
}
@media (min-width: 700px) {
  .is-mosaic {
    --star: 208px;
    --frieze: 68px;
    --rail: 12px;
  }
}
@media (max-height: 480px) {
  .is-mosaic {
    --frieze: 30px;
    --rise: 72px;
    --apex: -16px;
  }
}

/* Aurora: soft orbs in the theme's own colours. */
.aurora {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.gradient {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 50%;
  inline-size: 180vmax;
  block-size: 180vmax;
  margin-block-start: -90vmax;
  margin-inline-start: -90vmax;
  border-radius: 50%;
  opacity: 0.5;
  background: conic-gradient(
    from 0deg,
    color-mix(in srgb, var(--primary) 24%, transparent),
    color-mix(in srgb, var(--primary) 6%, var(--surface-2)),
    color-mix(in srgb, var(--primary) 18%, transparent),
    transparent 72%,
    color-mix(in srgb, var(--primary) 24%, transparent)
  );
  animation: turn 90s linear infinite;
}
.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(46px);
  opacity: 0.55;
}
.orb-a {
  inline-size: clamp(20rem, 52vmax, 60rem);
  aspect-ratio: 1;
  top: -22%;
  inset-inline-start: -18%;
  background: color-mix(in srgb, var(--primary) 55%, transparent);
  animation: drift-a 22s ease-in-out infinite alternate;
}
.orb-b {
  inline-size: clamp(18rem, 44vmax, 52rem);
  aspect-ratio: 1;
  bottom: -20%;
  inset-inline-end: -14%;
  background: color-mix(in srgb, var(--primary) 32%, var(--surface-2));
  animation: drift-b 28s ease-in-out infinite alternate;
}
.orb-c {
  inline-size: clamp(12rem, 26vmax, 30rem);
  aspect-ratio: 1;
  top: 34%;
  inset-inline-end: 22%;
  background: color-mix(in srgb, var(--primary) 24%, transparent);
  opacity: 0.5;
  animation: drift-a 34s ease-in-out infinite alternate-reverse;
}
.pattern {
  position: absolute;
  inset: 0;
  opacity: 0.11;
  background-image:
    radial-gradient(
      circle at 50% 50%,
      color-mix(in srgb, var(--fg) 45%, transparent) 1px,
      transparent 1.5px
    ),
    repeating-linear-gradient(
      45deg,
      color-mix(in srgb, var(--fg) 16%, transparent) 0 1px,
      transparent 1px 26px
    );
  background-size: 26px 26px, 26px 26px;
  mask-image: radial-gradient(120% 90% at 50% 45%, #000 24%, transparent 72%);
  -webkit-mask-image: radial-gradient(
    120% 90% at 50% 45%,
    #000 24%,
    transparent 72%
  );
}

@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
@keyframes drift-a {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(8%, 10%, 0) scale(1.12);
  }
}
@keyframes drift-b {
  from {
    transform: translate3d(0, 0, 0) scale(1.05);
  }
  to {
    transform: translate3d(-10%, -8%, 0) scale(0.95);
  }
}

@media (prefers-reduced-motion: reduce) {
  .gradient,
  .orb {
    animation: none;
  }
}
</style>
