// specs/mosques/spec.md — Position: where the device is, asked once by a tap, for a mosque
// one is standing at. Outside Brunei it is not used.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber, type Position } from '@wsb/core'
import { isInBrunei } from '@wsb/data/mosques'

export function useStandingAt(found: (at: Position) => void) {
  const { t, locale } = useI18n()
  const locating = ref(false)
  /** Why it is not known. */
  const problem = ref('')
  /** Metres, ready to show. */
  const accuracy = ref('')

  function look() {
    problem.value = accuracy.value = ''
    if (!('geolocation' in navigator)) {
      problem.value = t('mosques.failed')
      return
    }
    locating.value = true
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        locating.value = false
        if (!isInBrunei(coords.latitude, coords.longitude)) {
          problem.value = t('admin.mosques.outside')
          return
        }
        accuracy.value = formatNumber(Math.ceil(coords.accuracy), locale.value)
        found({ lat: coords.latitude, lng: coords.longitude })
      },
      (error) => {
        locating.value = false
        problem.value = t(error.code === error.PERMISSION_DENIED ? 'mosques.denied' : 'mosques.failed')
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    )
  }

  return { locating, problem, accuracy, look }
}
