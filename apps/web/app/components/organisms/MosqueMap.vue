<template>
  <section class="mosque-map" :aria-label="t('mosques.map.label')">
    <div class="frame">
      <component
        :is="canvas"
        v-if="canvas && state !== 'failed'"
        class="canvas"
        :items="items"
        :position="position"
        :selected="selected"
        @select="selected = $event"
        @ready="state = 'ready'"
        @failed="state = 'failed'"
      />
      <p v-if="state === 'loading'" class="over" role="status">{{ t('state.loading') }}</p>
      <div v-else-if="state === 'failed'" class="over problem" role="alert">
        <p>{{ t('mosques.map.failed') }}</p>
        <div class="actions">
          <button type="button" @click="open">{{ t('action.retry') }}</button>
          <button type="button" @click="$emit('list')">{{ t('mosques.map.toList') }}</button>
        </div>
      </div>
      <MosqueCard v-if="chosen && state === 'ready'" ref="card" class="chosen" :mosque="chosen" @close="selected = ''" @favourite="$emit('favourite', chosen.id)" />
    </div>
    <p v-if="missing" class="note">
      {{ t('mosques.map.missing', { count: formatNumber(missing, locale) }) }}
      <button type="button" class="link" @click="$emit('list')">{{ t('mosques.map.toList') }}</button>
    </p>
    <p class="note credit">
      {{ t('mosques.map.data') }}:
      <a v-for="[name, url] in CREDITS" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ name }}</a>
    </p>
  </section>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the mosques found, on a map.
import { computed, nextTick, onMounted, ref, shallowRef, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber, type Position } from '@wsb/core'
import MosqueCard from '../molecules/MosqueCard.vue'
import type { MosqueItem } from '~/utils/mosques'

const props = withDefaults(
  defineProps<{
    items: MosqueItem[]
    position: Position | null
    /** Fetches the map; stories give a stand-in, as the real one needs a connection. */
    fetchCanvas?: () => Promise<{ default: Component }>
  }>(),
  { fetchCanvas: () => import('./MapCanvas.vue') },
)
defineEmits<{ list: []; favourite: [id: string] }>()

const CREDITS = [
  ['OpenFreeMap', 'https://openfreemap.org'],
  ['© OpenMapTiles', 'https://www.openmaptiles.org/'],
  ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
] as const

const { t, locale } = useI18n()
const canvas = shallowRef<Component | null>(null)
const state = ref<'loading' | 'ready' | 'failed'>('loading')
const selected = ref('')
/** It goes with the search, too. */
const chosen = computed(() => props.items.find(({ id }) => id === selected.value))
const card = ref<InstanceType<typeof MosqueCard> | null>(null)
/** On a phone the foot of the map may be below the screen. */
watch(selected, async () => {
  await nextTick()
  card.value?.$el.scrollIntoView({ block: 'nearest' })
})
const missing = computed(() => props.items.filter(({ position }) => !position).length)

async function open() {
  state.value = 'loading'
  try {
    canvas.value = (await props.fetchCanvas()).default
  } catch {
    state.value = 'failed'
  }
}
onMounted(open)
</script>

<style scoped>
.mosque-map {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.frame {
  position: relative;
  block-size: clamp(20rem, 62dvh, 36rem);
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
  /* The map can be moved while the rest of it arrives. */
  pointer-events: none;
}
.problem {
  pointer-events: auto;
}
.problem p {
  margin: 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
}
.actions button {
  min-block-size: 2.75rem;
  padding: 0 var(--space-5);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--fg);
  font: inherit;
  cursor: pointer;
}
.chosen {
  position: absolute;
  inset-inline: var(--space-3);
  inset-block-end: var(--space-3);
  scroll-margin-block-end: var(--space-5);
}
.note {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-sm);
}
.link {
  min-block-size: 2.75rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent-text);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}
.credit {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-3);
  font-size: var(--text-xs);
}
.credit a {
  color: inherit;
}
</style>
