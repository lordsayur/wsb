// specs/web/spec.md — Page colour: what every page outside Home stands on.
import { computed } from 'vue'
import { useSettings } from '~/composables/useSettings'
import { useTheme } from '~/composables/useTheme'
import { pageColour } from '~/utils/background'

export function usePageColour() {
  const { theme, primary } = useTheme()
  const { background } = useSettings()
  return computed(() => pageColour(background.value, theme.value.mode, primary.value))
}
