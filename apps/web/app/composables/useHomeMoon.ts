// specs/moon-sighting/spec.md — Home's moon page. The calendar alone says whether it is due;
// only then is the astronomy library loaded.
import { computed, shallowRef, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MIN_ALTITUDE, moonWatch, type District, type HijriMonth, type TimeFormat } from '@wsb/core'
import { useHiddenApps } from '~/composables/useHiddenApps'
import {
  clockText,
  degrees,
  heightText,
  monthTitle,
  lowSkyFrame,
  toCriterionFacts,
  toMoonAnswer,
  whenText,
  type MoonFormat,
} from '~/utils/moon'

export function useHomeMoon(
  months: () => readonly HijriMonth[],
  today: () => string,
  district: () => District,
  timeFormat: () => TimeFormat,
) {
  const { t, locale } = useI18n()
  const hidden = useHiddenApps()
  const core = shallowRef<typeof import('@wsb/core/moon') | null>(null)
  const state = ref<'loading' | 'ready' | 'unavailable'>('loading')

  const watched = computed(() =>
    hidden.value.includes('moonSighting') ? null : moonWatch(months(), today()),
  )

  async function load() {
    if (core.value) return
    state.value = 'loading'
    try {
      core.value = await import('@wsb/core/moon')
      state.value = 'ready'
    } catch {
      state.value = 'unavailable'
    }
  }
  watch(
    () => watched.value !== null,
    (due) => {
      if (due && import.meta.client) void load()
    },
    { immediate: true },
  )

  const format = computed<MoonFormat>(() => ({
    t: (key, params) => t(key, params ?? {}),
    locale: locale.value,
    timeFormat: timeFormat(),
  }))

  const forecast = computed(() => {
    if (!core.value || !watched.value) return null
    const { DISTRICT_SITE, moonForecast } = core.value
    const site = DISTRICT_SITE[district()]
    const result = moonForecast(watched.value.month, months(), today())
    const evening = result.sites.find((item) => item.site === site)!
    const { sky, sunset } = evening
    return {
      picture: {
        sky,
        frame: lowSkyFrame(sky),
        minimum: degrees(MIN_ALTITUDE, locale.value),
        label: t('moon.sim.picture', {
          time: clockText(sunset, format.value),
          moon: heightText(sky.moon.altitude, format.value),
          sun: heightText(sky.sun.altitude, format.value),
          distance: degrees(sky.elongation, locale.value),
        }),
      },
      facts: toCriterionFacts(evening, format.value),
      answer: {
        ...toMoonAnswer(result, site, format.value),
        // The evening is named at the top of the page already.
        verdict: t(`moon.short.${result.visible ? 'visible' : 'hidden'}`),
      },
    }
  })

  /** What the page shows; null while no crescent is near. */
  const moon = computed(
    () =>
      watched.value && {
        title: monthTitle(watched.value.month, locale.value),
        when: whenText(watched.value, format.value),
        state: state.value,
        forecast: forecast.value,
      },
  )

  return { moon, load }
}
