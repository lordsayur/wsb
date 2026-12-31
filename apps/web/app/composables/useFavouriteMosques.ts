// specs/mosques/spec.md — Favourites: the mosques the reader starred, on their device.
import { favouriteStore } from '~/utils/personalStore'
import { usePersonalData } from './usePersonalData'

export function useFavouriteMosques() {
  const { data: favourites, saveFailed, save } = usePersonalData(favouriteStore)
  function toggle(id: string) {
    const kept = favourites.value.filter((other) => other !== id)
    save(kept.length < favourites.value.length ? kept : [...kept, id])
  }
  return { favourites, saveFailed, toggle }
}
