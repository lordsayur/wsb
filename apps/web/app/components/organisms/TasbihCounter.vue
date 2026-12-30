<template>
  <div class="tasbih-counter">
    <svg
      class="device"
      viewBox="0 0 300 400"
      role="img"
      :aria-label="label"
    >
      <path class="body" d="M150 16c-90 0-126 64-126 134 0 65 20 100 28 142 10 52 46 92 98 92s88-40 98-92c8-42 28-77 28-142 0-70-36-134-126-134Z" />
      <path class="body-inner" d="M150 28c-80 0-112 57-112 121 0 60 18 92 26 132 9 46 40 82 86 82s77-36 86-82c8-40 26-72 26-132 0-64-32-121-112-121Z" />
      <rect class="well" x="54" y="58" width="192" height="86" rx="14" />
      <g transform="translate(62 66)">
        <TasbihDisplay :digits="digits" />
      </g>

      <circle class="side-key" cx="95" cy="182" r="24" />
      <circle class="side-key" cx="205" cy="182" r="24" />
      <!-- Keyed by the beat, so every count replays the press from the start,
           whichever way it came: the key, the page or the keyboard. -->
      <circle
        v-if="milestone"
        :key="`ring-${beat}`"
        class="milestone-ring"
        cx="150"
        cy="282"
        r="62"
      />
      <circle
        :key="`key-${beat}`"
        class="main-key"
        :class="{ pressed: beat > 0 }"
        cx="150"
        cy="282"
        r="62"
      />
    </svg>

    <button
      type="button"
      class="device-button reset"
      data-guide="tasbih-reset"
      :aria-label="resetLabel"
      :title="resetLabel"
      @click.stop="emit('reset')"
    >
      <Icon name="lucide:rotate-ccw" aria-hidden="true" />
    </button>

    <button
      type="button"
      class="device-button decrement"
      :aria-label="decrementLabel"
      :title="decrementLabel"
      @click.stop="emit('decrement')"
    >
      <Icon name="lucide:minus" aria-hidden="true" />
    </button>

    <button
      type="button"
      class="device-button increment"
      :aria-label="incrementLabel"
      :title="incrementLabel"
      @click.stop="emit('increment')"
    >
      <Icon name="lucide:plus" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
// specs/web/spec.md — organism: the tasbih device. Counter state is owned by
// the page (or a composable); this only renders and emits.
import TasbihDisplay from '../molecules/TasbihDisplay.vue'

withDefaults(
  defineProps<{
    digits: string[]
    label: string
    incrementLabel: string
    decrementLabel: string
    resetLabel: string
    /** Goes up by one with each count, and presses the main key. */
    beat?: number
    /** The latest count landed on the notification step. */
    milestone?: boolean
  }>(),
  { beat: 0, milestone: false },
)

const emit = defineEmits<{ increment: []; decrement: []; reset: [] }>()
</script>

<style scoped>
.tasbih-counter {
  position: relative;
  width: min(21rem, 78vw);
  aspect-ratio: 3 / 4;
  margin: 0 auto;
}
.device {
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 18px 30px rgb(0 0 0 / 30%));
}
.body {
  fill: color-mix(in srgb, var(--surface-2) 88%, var(--fg));
  stroke: color-mix(in srgb, var(--fg) 28%, transparent);
  stroke-width: 10;
}
.body-inner {
  /* slop-ok: the device body is a physical colour */
  fill: color-mix(in srgb, var(--bg) 70%, #10161a);
  stroke: color-mix(in srgb, var(--fg) 10%, transparent);
  stroke-width: 2;
}
.well {
  /* slop-ok: the device body is a physical colour */
  fill: #182024;
  stroke: color-mix(in srgb, var(--fg) 14%, transparent);
  stroke-width: 3;
}
.side-key {
  fill: color-mix(in srgb, var(--fg) 12%, transparent);
  stroke: color-mix(in srgb, var(--fg) 18%, transparent);
  stroke-width: 2;
}
.main-key {
  fill: color-mix(in srgb, var(--fg) 22%, transparent);
  stroke: color-mix(in srgb, var(--fg) 26%, transparent);
  stroke-width: 2;
  transition: fill 0.12s ease-out;
  transform-box: fill-box;
  transform-origin: center;
}
.main-key.pressed {
  animation: key-press var(--dur-base) var(--ease-out);
}
.milestone-ring {
  fill: none;
  stroke: var(--primary);
  stroke-width: 4;
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: milestone 0.7s var(--ease-out);
}
@keyframes key-press {
  30% {
    transform: scale(0.93);
  }
}
@keyframes milestone {
  from {
    transform: scale(1);
    opacity: 1;
  }
  to {
    transform: scale(1.35);
    opacity: 0;
  }
}
.device-button {
  position: absolute;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: color-mix(in srgb, var(--fg) 80%, transparent);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
/* A near miss would count: the side keys take taps a full fingertip wide. */
.reset::after,
.decrement::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: max(100%, 2.75rem);
  aspect-ratio: 1;
  border-radius: 50%;
  translate: -50% -50%;
}
.device-button:active {
  background: color-mix(in srgb, var(--fg) 10%, transparent);
}
.device-button.reset {
  left: 23.67%;
  top: 40.5%;
  width: 16%;
  aspect-ratio: 1;
  font-size: 1.1rem;
}
.device-button.decrement {
  left: 60.33%;
  top: 40.5%;
  width: 16%;
  aspect-ratio: 1;
  font-size: 1.1rem;
}
.device-button.increment {
  left: 30%;
  top: 55%;
  width: 40%;
  aspect-ratio: 1;
  font-size: 2rem;
  color: color-mix(in srgb, var(--fg) 65%, transparent);
}
.increment:active {
  background: color-mix(in srgb, var(--primary) 18%, transparent);
}
.tasbih-counter:hover .main-key {
  fill: color-mix(in srgb, var(--fg) 26%, transparent);
}
</style>
