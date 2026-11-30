// specs/web/spec.md — display settings persisted in cookies and applied during
// SSR so the first paint matches the saved choices.
import type { TimeFormat } from '@wsb/core'
import { DEFAULT_TIME_FORMAT, isTimeFormat } from '@wsb/core'
import { DEFAULT_HAND_MODE, isHandMode, type HandMode } from '~/utils/handMode'
import {
  DEFAULT_BACKGROUND,
  isBackgroundStyle,
  type BackgroundStyle,
} from '~/utils/background'

export const TIME_FORMAT_COOKIE = 'wsb.timeFormat'
export const HAND_MODE_COOKIE = 'wsb.handMode'
export const BACKGROUND_COOKIE = 'wsb.background'
export const NIGHT_LIGHT_COOKIE = 'wsb.nightLight'

export type NightLightSetting = 'on' | 'off'

export function isNightLightSetting(value: unknown): value is NightLightSetting {
  return value === 'on' || value === 'off'
}

const cookieOptions = {
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax' as const,
}

export function useSettings() {
  const cookie = useCookie<string | null>(TIME_FORMAT_COOKIE, cookieOptions)
  const handCookie = useCookie<string | null>(HAND_MODE_COOKIE, cookieOptions)
  const backgroundCookie = useCookie<string | null>(
    BACKGROUND_COOKIE,
    cookieOptions,
  )
  const nightLightCookie = useCookie<string | null>(
    NIGHT_LIGHT_COOKIE,
    cookieOptions,
  )
  const timeFormat = useState<TimeFormat>('wsb:timeFormat', () =>
    isTimeFormat(cookie.value) ? cookie.value : DEFAULT_TIME_FORMAT,
  )
  const handMode = useState<HandMode>('wsb:handMode', () =>
    isHandMode(handCookie.value) ? handCookie.value : DEFAULT_HAND_MODE,
  )
  const background = useState<BackgroundStyle>('wsb:background', () =>
    isBackgroundStyle(backgroundCookie.value)
      ? backgroundCookie.value
      : DEFAULT_BACKGROUND,
  )
  /** The wall's night light, explicitly chosen. Absent (`null`), it follows
   *  the app's own theme instead — see summary.vue, which is where that
   *  default is resolved, not here. */
  const nightLight = useState<NightLightSetting | null>('wsb:nightLight', () =>
    isNightLightSetting(nightLightCookie.value) ? nightLightCookie.value : null,
  )

  function setTimeFormat(next: TimeFormat) {
    if (!isTimeFormat(next)) return
    timeFormat.value = next
    cookie.value = next
  }

  function setHandMode(next: HandMode) {
    if (!isHandMode(next)) return
    handMode.value = next
    handCookie.value = next
  }

  function setBackground(next: BackgroundStyle) {
    if (!isBackgroundStyle(next)) return
    background.value = next
    backgroundCookie.value = next
  }

  function setNightLight(next: NightLightSetting) {
    if (!isNightLightSetting(next)) return
    nightLight.value = next
    nightLightCookie.value = next
  }

  return {
    timeFormat,
    setTimeFormat,
    handMode,
    setHandMode,
    background,
    setBackground,
    nightLight,
    setNightLight,
  }
}
