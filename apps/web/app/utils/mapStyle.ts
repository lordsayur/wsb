// specs/mosques/spec.md — Map: our own small style over OpenFreeMap's data, drawn in
// the app's colours. Pure, so it is tested without a map.
import type { CircleLayerSpecification, ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'
import type { Position } from '@wsb/core'

/** The theme tokens the map is made of, as #rrggbb. */
export interface MapColors {
  bg: string
  fg: string
  primary: string
  primaryFg: string
}

export interface MapPoint {
  id: string
  name: string
  position: Position | null
  favourite?: boolean
  /** Dimmed when it is not. */
  active?: boolean
}

/** What the map looks at. */
export interface MapView {
  at: Position
  zoom: number
}

const TILES = 'https://tiles.openfreemap.org'
/** West, south, east, north: Brunei with room around it. */
export const MAP_BOUNDS: [number, number, number, number] = [113.4, 3.6, 116, 5.7]
export const BASE = 'base'
export const MOSQUES = 'mosques'
/** The layers a tap can hit. */
export const TAPPABLE = ['favourites', 'mosques', 'groups']

/** What makes water and forest read as such, mixed thinly into the page's colour. */
const WATER = '#3b82a6'
const FOREST = '#3f8f5a'

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))

/** `share` of `over` in `under`: 0 is all `under`, 1 is all `over`. */
export function mix(under: string, over: string, share: number): string {
  const top = channels(over)
  const parts = channels(under).map((value, i) => Math.round(value + (top[i]! - value) * share))
  return `rgb(${parts.join(',')})`
}

const points = (list: { id: string; name: string; at: Position; active?: boolean }[]) => ({
  type: 'FeatureCollection' as const,
  features: list.map(({ id, name, at, active = true }) => ({
    type: 'Feature' as const,
    properties: { id, name, active },
    geometry: { type: 'Point' as const, coordinates: [at.lng, at.lat] },
  })),
})

export function mosquePoints(items: readonly MapPoint[]) {
  return points(items.flatMap(({ id, name, position, active }) =>
    position ? [{ id, name, at: position, active }] : [],
  ))
}

/** Favourites stand apart, so that no group swallows them. */
const apart = (items: readonly MapPoint[], favourite: boolean) =>
  mosquePoints(items.filter((item) => (item.favourite ?? false) === favourite))

const DIM: ExpressionSpecification = ['case', ['get', 'active'], 1, 0.4]

/** Tapped points are easier to find, so the chosen one is bigger with a wider ring. */
const dot = ({ fg, primary }: MapColors, selected: string, radius = 7): CircleLayerSpecification['paint'] => ({
  'circle-color': primary,
  'circle-radius': ['case', ['==', ['get', 'id'], selected], radius + 4, radius],
  'circle-stroke-color': fg,
  'circle-stroke-width': ['case', ['==', ['get', 'id'], selected], 3, 1.5],
  'circle-opacity': DIM,
  'circle-stroke-opacity': DIM,
})

export function mapStyle(
  colors: MapColors,
  items: readonly MapPoint[],
  reader: Position | null,
  selected = '',
): StyleSpecification {
  const { bg, fg, primary, primaryFg } = colors
  const halo = { 'text-halo-color': bg, 'text-halo-width': 1.5 }

  const fill = (id: string, layer: string, color: string, filter?: FilterSpecification): LayerSpecification => ({
    id,
    type: 'fill',
    source: BASE,
    'source-layer': layer,
    ...(filter && { filter }),
    paint: { 'fill-color': color, 'fill-antialias': false },
  })
  const road = (id: string, classes: string[], minzoom: number, share: number, width: number): LayerSpecification => ({
    id,
    type: 'line',
    source: BASE,
    'source-layer': 'transportation',
    minzoom,
    filter: ['match', ['get', 'class'], classes, true, false],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': mix(bg, fg, share),
      'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], minzoom, 0.5, 18, width],
    },
  })
  const place = (id: string, classes: string[], minzoom: number, size: number, share: number): LayerSpecification => ({
    id,
    type: 'symbol',
    source: BASE,
    'source-layer': 'place',
    minzoom,
    filter: ['match', ['get', 'class'], classes, true, false],
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8 },
    paint: { 'text-color': mix(bg, fg, share), ...halo },
  })

  return {
    version: 8,
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      // Credited under the map, in the page's own words.
      [BASE]: { type: 'vector', url: `${TILES}/planet` },
      [MOSQUES]: {
        type: 'geojson',
        data: apart(items, false),
        cluster: true,
        clusterRadius: 36,
        clusterMaxZoom: 13,
      },
      favourites: { type: 'geojson', data: apart(items, true) },
      reader: {
        type: 'geojson',
        data: points(reader ? [{ id: 'reader', name: '', at: reader }] : []),
      },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': bg } },
      fill('forest', 'landcover', mix(bg, FOREST, 0.12), ['==', ['get', 'class'], 'wood']),
      fill('town', 'landuse', mix(bg, fg, 0.04), ['==', ['get', 'class'], 'residential']),
      fill('water', 'water', mix(bg, WATER, 0.28)),
      {
        id: 'rivers',
        type: 'line',
        source: BASE,
        'source-layer': 'waterway',
        minzoom: 9,
        paint: { 'line-color': mix(bg, WATER, 0.28) },
      },
      { ...fill('buildings', 'building', mix(bg, fg, 0.1)), minzoom: 14 } as LayerSpecification,
      road('lanes', ['minor', 'service', 'track'], 12, 0.14, 12),
      road('roads', ['secondary', 'tertiary'], 9, 0.2, 18),
      road('highways', ['motorway', 'trunk', 'primary'], 6, 0.3, 22),
      {
        id: 'border',
        type: 'line',
        source: BASE,
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': mix(bg, fg, 0.5), 'line-dasharray': [3, 2] },
      },
      {
        id: 'road-names',
        type: 'symbol',
        source: BASE,
        'source-layer': 'transportation_name',
        minzoom: 13,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
        },
        paint: { 'text-color': mix(bg, fg, 0.6), ...halo },
      },
      place('villages', ['village', 'suburb', 'neighbourhood', 'hamlet'], 11, 11, 0.6),
      place('towns', ['town', 'city'], 6, 14, 0.8),
      {
        id: 'reader-near',
        type: 'circle',
        source: 'reader',
        paint: { 'circle-color': fg, 'circle-opacity': 0.18, 'circle-radius': 18 },
      },
      {
        id: 'reader',
        type: 'circle',
        source: 'reader',
        paint: { 'circle-color': fg, 'circle-radius': 6, 'circle-stroke-color': bg, 'circle-stroke-width': 3 },
      },
      {
        id: 'groups',
        type: 'circle',
        source: MOSQUES,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': primary,
          'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19],
          'circle-stroke-color': fg,
          'circle-stroke-width': 1.5,
        },
      },
      {
        id: 'group-counts',
        type: 'symbol',
        source: MOSQUES,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['to-string', ['get', 'point_count']],
          'text-font': ['Noto Sans Bold'],
          'text-size': 13,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': primaryFg },
      },
      {
        id: 'mosques',
        type: 'circle',
        source: MOSQUES,
        filter: ['!', ['has', 'point_count']],
        paint: dot(colors, selected),
      },
      {
        id: 'mosque-names',
        type: 'symbol',
        source: MOSQUES,
        minzoom: 12,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
          'text-anchor': 'top',
          'text-offset': [0, 0.9],
          'text-max-width': 10,
        },
        paint: { 'text-color': fg, ...halo },
      },
      { id: 'favourites', type: 'circle', source: 'favourites', paint: dot(colors, selected, 12) },
      {
        id: 'stars',
        type: 'symbol',
        source: 'favourites',
        layout: {
          'text-field': '★',
          'text-font': ['Noto Sans Regular'],
          'text-size': 18,
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: { 'text-color': primaryFg },
      },
      {
        id: 'favourite-names',
        type: 'symbol',
        source: 'favourites',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 13,
          // Round the dot, wherever there is room beside another favourite's name.
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 1.2,
          'text-max-width': 10,
        },
        paint: { 'text-color': fg, ...halo },
      },
    ],
  }
}
