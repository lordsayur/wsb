import { describe, expect, it } from 'vitest'
import { mapStyle, mix, mosquePoints } from './mapStyle'

// specs/mosques/spec.md — Map.
const dark = { bg: '#191c1f', fg: '#f4f4f1', primary: '#facc15', primaryFg: '#1c1917' }
const light = { ...dark, bg: '#faf8f2', fg: '#1c1917' }
const items = [
  { id: 'a', name: 'Masjid A', position: { lat: 4.9, lng: 114.9 } },
  { id: 'b', name: 'Masjid B', position: null },
]
const layer = (style: ReturnType<typeof mapStyle>, id: string) => style.layers.find((item) => item.id === id)!

describe('map', () => {
  it('leaves out a mosque without a position', () => {
    const { features } = mosquePoints(items)
    expect(features.map(({ properties }) => properties.id)).toEqual(['a'])
    expect(features[0]!.geometry.coordinates).toEqual([114.9, 4.9])
  })
  it('keeps favourites out of the groups', () => {
    const { sources } = mapStyle(dark, [{ ...items[0]!, favourite: true }, { ...items[0]!, id: 'c' }], null)
    const found = (id: string) =>
      (sources[id] as unknown as { data: ReturnType<typeof mosquePoints> }).data.features.map(
        ({ properties }) => properties.id,
      )
    expect(found('mosques')).toEqual(['c'])
    expect(found('favourites')).toEqual(['a'])
    expect(sources.favourites).not.toHaveProperty('cluster')
  })
  it('dims one that is not active', () => {
    const { features } = mosquePoints([items[0]!, { ...items[0]!, id: 'c', active: false }])
    expect(features.map(({ properties }) => properties.active)).toEqual([true, false])
    for (const id of ['mosques', 'favourites']) {
      expect(layer(mapStyle(dark, items, null), id).paint).toMatchObject({
        'circle-opacity': ['case', ['get', 'active'], 1, 0.4],
      })
    }
  })
  it('mixes colours', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('rgb(0,0,0)')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('rgb(128,128,128)')
    expect(mix('#102030', '#ffffff', 1)).toBe('rgb(255,255,255)')
  })
  it('takes the colours of the theme', () => {
    expect(layer(mapStyle(dark, items, null), 'land').paint).toEqual({ 'background-color': '#191c1f' })
    expect(layer(mapStyle(light, items, null), 'land').paint).toEqual({ 'background-color': '#faf8f2' })
    expect(layer(mapStyle({ ...light, primary: '#10b981' }, items, null), 'groups').paint).toMatchObject({
      'circle-color': '#10b981',
    })
  })
  it('shows the reader only once their position is known', () => {
    const reader = (position: { lat: number; lng: number } | null) =>
      mapStyle(dark, items, position).sources.reader as { data: { features: unknown[] } }
    expect(reader(null).data.features).toEqual([])
    expect(reader({ lat: 4.9, lng: 114.9 }).data.features).toHaveLength(1)
  })
})
