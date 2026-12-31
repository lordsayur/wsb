// specs/mosques/spec.md — Pinning a mosque: where the map opens, and what counts as close.
import type { MosqueDistrict, Position } from '@wsb/core'
import { isInBrunei } from '@wsb/data/mosques'
import type { MapView } from './mapStyle'

/** From here single buildings are told apart. */
export const PIN_ZOOM = 16
/** Roughly the middle of where people live. */
const DISTRICTS: Record<MosqueDistrict, Position> = {
  bruneiMuara: { lat: 4.91, lng: 114.92 },
  tutong: { lat: 4.78, lng: 114.67 },
  belait: { lat: 4.6, lng: 114.25 },
  temburong: { lat: 4.7, lng: 115.08 },
}

/** The pin there is, else where the reader stands, else the district. */
export function pinStart(pin: Position | null, reader: Position | null, district: MosqueDistrict): MapView {
  if (pin) return { at: pin, zoom: PIN_ZOOM + 1 }
  if (reader && isInBrunei(reader.lat, reader.lng)) return { at: reader, zoom: PIN_ZOOM }
  return { at: DISTRICTS[district], zoom: 11 }
}

export function pinProblem({ at, zoom }: MapView): 'closer' | 'outside' | null {
  if (!isInBrunei(at.lat, at.lng)) return 'outside'
  return zoom < PIN_ZOOM ? 'closer' : null
}

/** Five decimals are about a metre. */
export const toPin = ({ lat, lng }: Position): Position => ({ lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) })
