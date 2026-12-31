// specs/mosques/spec.md — where the reader is. It is asked for by their own tap; after
// that the device remembers that they use it, and it is found by itself. The position
// stays in memory: never stored, never sent.
import { onBeforeUnmount, onMounted } from 'vue'
import type { Position } from '@wsb/core'
import { looksByItself, readLocationChoice, type LocationChoice } from '~/utils/locationChoice'

export type PositionState = 'idle' | 'locating' | 'ready' | 'denied' | 'failed'

const CHOICE_KEY = 'wsb.useLocation'
/** Back on screen after this long, the reader may be somewhere else. */
const LOOK_AGAIN_MS = 15 * 60_000

function readChoice(): LocationChoice {
  try {
    return readLocationChoice(localStorage.getItem(CHOICE_KEY))
  } catch {
    return null
  }
}

function saveChoice(choice: LocationChoice) {
  try {
    if (choice) localStorage.setItem(CHOICE_KEY, choice)
    else localStorage.removeItem(CHOICE_KEY)
  } catch {
    // Best effort: without storage the reader taps the button next time.
  }
}

async function readPermission(): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state
  } catch {
    return null
  }
}

export function usePosition() {
  const position = useState<Position | null>('wsb:position', () => null)
  const state = useState<PositionState>('wsb:positionState', () => 'idle')
  const lookedAt = useState('wsb:positionLookedAt', () => 0)

  function look(tapped: boolean) {
    if (state.value === 'locating') return
    if (!('geolocation' in navigator)) {
      if (tapped) state.value = 'failed'
      return
    }
    lookedAt.value = Date.now()
    // Looking again keeps showing the earlier position meanwhile.
    if (!position.value) state.value = 'locating'
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Stopped while this was on its way.
        if (state.value === 'idle') return
        position.value = { lat: coords.latitude, lng: coords.longitude }
        state.value = 'ready'
        if (tapped) saveChoice('on')
      },
      (error) => {
        if (state.value === 'idle') return
        const denied = error.code === error.PERMISSION_DENIED
        if (denied) saveChoice(null)
        // An earlier position is still better than none.
        if (position.value) state.value = 'ready'
        else if (tapped) state.value = denied ? 'denied' : 'failed'
        else state.value = 'idle'
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    )
  }

  async function lookByItself() {
    if (looksByItself(readChoice(), await readPermission())) look(false)
  }

  function forget() {
    saveChoice('off')
    position.value = null
    state.value = 'idle'
  }

  function onVisible() {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lookedAt.value >= LOOK_AGAIN_MS) void lookByItself()
  }

  onMounted(() => {
    void lookByItself()
    document.addEventListener('visibilitychange', onVisible)
  })
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

  return { position, state, locate: () => look(true), forget }
}
