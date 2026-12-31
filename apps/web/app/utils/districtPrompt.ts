// specs/web/spec.md — district prompt: the districts the reader said "Not now" to, for
// as long as they keep the district they had chosen then.
import { isDistrict, type District } from '@wsb/core'

export interface Declined {
  chosen: District
  places: District[]
}

export function readDeclined(value: string | null): Declined | null {
  try {
    const { chosen, places } = JSON.parse(value ?? '') as Record<string, unknown>
    if (!isDistrict(chosen) || !Array.isArray(places)) return null
    return { chosen, places: places.filter(isDistrict) }
  } catch {
    return null
  }
}

/** The district to offer, or null when there is nothing to ask. */
export function districtToOffer(
  place: District | null,
  chosen: District,
  declined: Declined | null,
): District | null {
  if (!place || place === chosen) return null
  return declined?.chosen === chosen && declined.places.includes(place) ? null : place
}

export function decline(place: District, chosen: District, declined: Declined | null): Declined {
  const earlier = declined?.chosen === chosen ? declined.places : []
  return { chosen, places: [...new Set([...earlier, place])] }
}
