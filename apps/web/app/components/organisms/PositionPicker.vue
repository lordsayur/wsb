<template>
  <div class="picker">
    <p v-if="pin" :id="`${id}-pinned`" class="pinned">
      <Icon name="lucide:check" aria-hidden="true" />
      {{ t('mosques.pin.pinned') }}
    </p>
    <div class="actions">
      <button type="button" class="button" aria-haspopup="dialog" :aria-describedby="pin ? `${id}-pinned` : undefined" @click="show">
        <Icon name="lucide:map-pin" aria-hidden="true" />
        {{ t(pin ? 'mosques.pin.change' : 'mosques.pin.open') }}
      </button>
      <button v-if="pin" type="button" class="button" @click="remove">{{ t('mosques.pin.remove') }}</button>
    </div>

    <dialog ref="dialog" :aria-labelledby="`${id}-title`" @close="closed">
      <div v-if="open" class="sheet">
        <header>
          <h2 :id="`${id}-title`">{{ t('mosques.pin.title') }}</h2>
          <button type="button" class="close" :aria-label="t('action.close')" @click="dialog?.close()">
            <Icon name="lucide:x" aria-hidden="true" />
          </button>
        </header>
        <p class="hint">{{ t('mosques.pin.hint') }}</p>
        <div class="frame">
          <component
            :is="canvas"
            v-if="canvas && state !== 'failed'"
            class="canvas"
            :items="others"
            :position="here"
            :start="start"
            @moved="view = $event"
            @ready="state = 'ready'"
            @failed="state = 'failed'"
          />
          <p v-if="state === 'loading'" class="over" role="status">{{ t('state.loading') }}</p>
          <div v-else-if="state === 'failed'" class="over problem" role="alert">
            <p>{{ t('mosques.pin.failed') }}</p>
            <button type="button" class="button" @click="load">{{ t('action.retry') }}</button>
          </div>
          <svg v-else class="mark" viewBox="0 0 24 32" aria-hidden="true">
            <path d="M12 31C12 31 22.5 18.5 22.5 11.5a10.5 10.5 0 0 0-21 0C1.5 18.5 12 31 12 31Z" />
            <circle cx="12" cy="11.5" r="4" />
          </svg>
        </div>
        <MapCredit />
        <template v-if="state !== 'failed'">
          <p class="note" role="status">{{ note }}</p>
          <div class="actions">
            <button type="button" class="button" :disabled="locating" @click="look">
              {{ t(locating ? 'mosques.locating' : 'mosques.locate') }}
            </button>
            <button type="button" class="button main" :disabled="state !== 'ready' || !!wrong" @click="use">
              {{ t('mosques.pin.use') }}
            </button>
          </div>
        </template>
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: chooses the exact spot of a mosque. The pin stays in the
// middle and the map moves under it, which a thumb does more exactly than dragging a pin.
import { computed, nextTick, ref, shallowRef, useId, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MosqueDistrict, Position } from '@wsb/core'
import MapCredit from '../atoms/MapCredit.vue'
import { useStandingAt } from '~/composables/useStandingAt'
import type { MapPoint, MapView } from '~/utils/mapStyle'
import { PIN_ZOOM, pinProblem, pinStart, toPin } from '~/utils/pin'

const props = withDefaults(
  defineProps<{
    district: MosqueDistrict
    /** Where the reader is, when the app knows it already. */
    reader?: Position | null
    /** The mosques there are, so that none is added twice. */
    others?: MapPoint[]
    /** Fetches the map; stories give a stand-in, as the real one needs a connection. */
    fetchCanvas?: () => Promise<{ default: Component }>
  }>(),
  { reader: null, others: () => [], fetchCanvas: () => import('./MapCanvas.vue') },
)
const pin = defineModel<Position | null>({ required: true })

const { t } = useI18n()
const id = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const open = ref(false)
const canvas = shallowRef<Component | null>(null)
const state = ref<'loading' | 'ready' | 'failed'>('loading')
const start = shallowRef<MapView>()
const view = shallowRef<MapView>()
const here = shallowRef<Position | null>(null)

const { locating, problem, look } = useStandingAt((at) => {
  here.value = at
  start.value = { at, zoom: PIN_ZOOM + 1 }
})
const wrong = computed(() => (view.value ? pinProblem(view.value) : 'closer'))
const note = computed(() => problem.value || (wrong.value && state.value === 'ready' ? t(`mosques.pin.${wrong.value}`) : ''))

async function load() {
  state.value = 'loading'
  try {
    canvas.value = (await props.fetchCanvas()).default
  } catch {
    state.value = 'failed'
  }
}
async function show() {
  here.value = props.reader
  start.value = view.value = pinStart(pin.value, props.reader, props.district)
  problem.value = ''
  open.value = true
  await nextTick()
  // Open first: the map measures the room it gets.
  dialog.value?.showModal()
  await load()
}
function closed() {
  open.value = false
  canvas.value = null
}
function use() {
  pin.value = toPin(view.value!.at)
  dialog.value?.close()
}
function remove(event: MouseEvent) {
  // This button goes away; the one before it stays.
  const before = (event.currentTarget as HTMLElement).previousElementSibling as HTMLElement | null
  pin.value = null
  before?.focus()
}
</script>

<style scoped src="../../assets/css/form.css" />
<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.button {
  gap: var(--space-2);
}
.pinned {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
}
dialog {
  inline-size: 100vw;
  max-inline-size: 100vw;
  block-size: 100dvh;
  max-block-size: 100dvh;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--bg);
  color: var(--fg);
}
.sheet {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-inline-size: 48rem;
  block-size: 100%;
  margin-inline: auto;
  padding: calc(var(--space-3) + env(safe-area-inset-top)) var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom));
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  margin: 0;
  font-size: var(--text-xl);
}
.close {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  border: 0;
  background: none;
  color: inherit;
  font-size: var(--text-xl);
  cursor: pointer;
}
.frame {
  position: relative;
  flex: 1;
  min-block-size: 10rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  overflow: hidden;
}
.canvas {
  block-size: 100%;
}
.over {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-5);
  color: var(--muted);
  text-align: center;
  pointer-events: none;
}
.problem {
  pointer-events: auto;
}
.problem p {
  margin: 0;
}
/* Its tip is the middle of the map. */
.mark {
  position: absolute;
  inset-block-end: 50%;
  left: 50%;
  inline-size: 2.25rem;
  block-size: 3rem;
  transform: translateX(-50%);
  pointer-events: none;
}
.mark path {
  fill: var(--fg);
  stroke: var(--bg);
  stroke-width: 1.5;
}
.mark circle {
  fill: var(--bg);
}
.note {
  min-block-size: 1.5em;
  margin: 0;
  font-size: var(--text-sm);
}
.sheet .actions .button {
  flex: 1 1 auto;
}
</style>
