// specs/web/spec.md — district prompt: offers the district the reader is in, and
// remembers "Not now" on the device.
import { computed, onMounted, ref, watch, type Ref } from 'vue'
import type { District } from '@wsb/core'
import { decline, districtToOffer, readDeclined, type Declined } from '~/utils/districtPrompt'

const DECLINED_KEY = 'wsb.districtPromptDismissed'

export function useDistrictPrompt(place: Ref<District | null>, chosen: Ref<District>) {
  const declined = ref<Declined | null>(null)

  function save(next: Declined | null) {
    declined.value = next
    try {
      if (next) localStorage.setItem(DECLINED_KEY, JSON.stringify(next))
      else localStorage.removeItem(DECLINED_KEY)
    } catch {
      // Best effort: without storage it lasts for this visit.
    }
  }

  onMounted(() => {
    try {
      declined.value = readDeclined(localStorage.getItem(DECLINED_KEY))
    } catch {
      // Storage is blocked.
    }
    // Another district was chosen elsewhere in the app since.
    if (declined.value && declined.value.chosen !== chosen.value) save(null)
  })

  // Whoever has just picked a district knows where they are: do not ask right away.
  watch(chosen, (next) => {
    save(place.value && place.value !== next ? decline(place.value, next, null) : null)
  })

  return {
    offer: computed(() => districtToOffer(place.value, chosen.value, declined.value)),
    dismiss() {
      if (place.value) save(decline(place.value, chosen.value, declined.value))
    },
  }
}
