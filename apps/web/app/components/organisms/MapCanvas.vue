<template>
  <div class="canvas">
    <div ref="box" class="map" dir="ltr" />
    <div class="zoom">
      <button type="button" :aria-label="t('mosques.map.zoomIn')" @click="map?.zoomIn()">
        <Icon name="lucide:plus" aria-hidden="true" />
      </button>
      <button type="button" :aria-label="t('mosques.map.zoomOut')" @click="map?.zoomOut()">
        <Icon name="lucide:minus" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// specs/mosques/spec.md — organism: the map itself. It carries the map library, so
// only `MosqueMap` loads it, and only once the map is opened.
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { LngLatBounds, Map as LibreMap, setWorkerUrl, type GeoJSONSource, type MapMouseEvent } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Position } from '@wsb/core'
import { BASE, MAP_BOUNDS, MOSQUES, TAPPABLE, mapStyle, type MapPoint, type MapView } from '~/utils/mapStyle'

const props = defineProps<{
  items: MapPoint[]
  position: Position | null
  selected?: string
  /** To choose a spot: where to look first. A tap then goes there, and `moved` tells the middle. */
  start?: MapView
}>()
const emit = defineEmits<{ select: [id: string]; ready: []; failed: []; moved: [view: MapView] }>()

const { t } = useI18n()
const box = ref<HTMLElement | null>(null)
const map = shallowRef<LibreMap | null>(null)
let observer: MutationObserver | undefined

function style() {
  const tokens = getComputedStyle(document.documentElement)
  const token = (name: string) => tokens.getPropertyValue(name).trim()
  return mapStyle(
    { bg: token('--bg'), fg: token('--fg'), primary: token('--primary'), primaryFg: token('--primary-fg') },
    props.items,
    props.position,
    props.selected,
  )
}
/** Only what differs is redrawn. */
const restyle = () => map.value?.setStyle(style())

const [west, south, east, north] = MAP_BOUNDS
const inside = ({ lat, lng }: Position) => lng > west && lng < east && lat > south && lat < north

/** All the mosques found, close enough to tell them apart. */
function fit(animate = true) {
  const bounds = new LngLatBounds()
  for (const { position } of props.items) if (position) bounds.extend([position.lng, position.lat])
  if (!bounds.isEmpty()) map.value?.fitBounds(bounds, { padding: 40, maxZoom: 14, animate })
}
const goTo = ({ lat, lng }: Position) => map.value?.easeTo({ center: [lng, lat], zoom: 13 })

/** A finger is wider than a dot, so near is a hit. */
async function tap({ point, lngLat, target }: MapMouseEvent) {
  if (props.start) return void target.easeTo({ center: lngLat })
  const around: [[number, number], [number, number]] = [
    [point.x - 12, point.y - 12],
    [point.x + 12, point.y + 12],
  ]
  const [hit] = target.queryRenderedFeatures(around, { layers: TAPPABLE })
  if (hit?.geometry.type !== 'Point') return emit('select', '')
  const center = hit.geometry.coordinates as [number, number]
  if (hit.layer.id !== 'groups') {
    emit('select', String(hit.properties.id))
    // Above the middle, clear of the card.
    target.easeTo({ center, offset: [0, -40] })
    return
  }
  const zoom = await target
    .getSource<GeoJSONSource>(MOSQUES)!
    .getClusterExpansionZoom(Number(hit.properties.cluster_id))
  target.easeTo({ center, zoom: zoom + 0.5 })
}

onMounted(() => {
  let drawn = false
  try {
    setWorkerUrl(workerUrl)
    map.value = new LibreMap({
      container: box.value!,
      style: style(),
      bounds: MAP_BOUNDS,
      maxBounds: MAP_BOUNDS,
      maxZoom: 18,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
  } catch {
    // No WebGL here.
    emit('failed')
    return
  }
  map.value.touchZoomRotate.disableRotation()
  map.value.keyboard.disableRotation()
  map.value.on('click', tap)
  map.value.on('sourcedata', (event) => {
    if (event.sourceId !== BASE || !event.tile || drawn) return
    drawn = true
    emit('ready')
  })
  // Once some of it is drawn, a missing piece is no reason to take it away.
  map.value.on('error', () => {
    if (!drawn) emit('failed')
  })
  if (props.start) {
    const { at, zoom } = props.start
    map.value.on('moveend', ({ target }) => {
      const { lat, lng } = target.getCenter()
      emit('moved', { at: { lat, lng }, zoom: target.getZoom() })
    })
    map.value.jumpTo({ center: [at.lng, at.lat], zoom })
  } else if (props.position && inside(props.position)) {
    map.value.jumpTo({ center: [props.position.lng, props.position.lat], zoom: 12 })
  } else fit(false)

  observer = new MutationObserver(restyle)
  observer.observe(document.documentElement, { attributeFilter: ['data-theme', 'style'] })
})
onBeforeUnmount(() => {
  observer?.disconnect()
  map.value?.remove()
})

watch([() => props.items, () => props.position, () => props.selected], restyle)
watch(
  () => props.items.map(({ id }) => id).toSorted().join(),
  () => fit(),
)
watch(
  () => props.position,
  (position, before) => {
    if (position && !before && !props.start && inside(position)) goTo(position)
  },
)
watch(
  () => props.start,
  (start) => {
    if (start) map.value?.easeTo({ center: [start.at.lng, start.at.lat], zoom: start.zoom })
  },
)
</script>

<style scoped>
.canvas {
  position: relative;
}
.map {
  position: absolute;
  inset: 0;
}
.map :deep(.maplibregl-canvas:focus-visible) {
  outline: 2px solid var(--accent-text);
  outline-offset: -2px;
}
.zoom {
  position: absolute;
  inset-block-start: var(--space-3);
  inset-inline-end: var(--space-3);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  overflow: hidden;
}
.zoom button {
  display: grid;
  place-items: center;
  inline-size: 2.75rem;
  block-size: 2.75rem;
  border: 0;
  background: transparent;
  color: var(--fg);
  font-size: var(--text-lg);
  cursor: pointer;
}
.zoom button:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: -2px;
}
.zoom button + button {
  border-block-start: 1px solid var(--border);
}
</style>
