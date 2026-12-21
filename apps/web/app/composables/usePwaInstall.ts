// specs/web/spec.md — install: prompt a browser visitor to install the PWA,
// remember a dismissal, and keep a menu entry so installing later is always
// possible. The root provides one instance (app.vue), so the banner and every
// menu share the same prompt and one dialog; a component rendered without the
// app (Storybook) falls back to its own instance.
import type { ComputedRef, InjectionKey } from 'vue'
import { computed, inject, onMounted, provide, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { isIosDevice, isStandaloneDisplay } from '~/utils/pwaInstall'

const DISMISS_KEY = 'wsb.pwaInstallDismissed'

export interface PwaInstall {
  installed: ComputedRef<boolean>
  showBanner: ComputedRef<boolean>
  showMenuEntry: ComputedRef<boolean>
  helpOpen: ReturnType<typeof ref<boolean>>
  helpTitle: ComputedRef<string>
  helpSteps: ComputedRef<string[]>
  requestInstall: () => Promise<void>
  dismissBanner: () => void
  closeHelp: () => void
}

const PWA_INSTALL_KEY: InjectionKey<PwaInstall> = Symbol('wsb.pwaInstall')

/**
 * `$pwa` comes from a Nuxt plugin. Stories run without the Nuxt runtime, so
 * look the app up defensively (`typeof` never throws on an undeclared name).
 */
function nuxtPwa() {
  const app = typeof useNuxtApp === 'function' ? useNuxtApp() : undefined
  return app?.$pwa
}

function createPwaInstall(): PwaInstall {
  const { t } = useI18n()
  const $pwa = nuxtPwa()

  // Client-only, so the server pass and stories render no install UI.
  const ready = ref(false)
  const dismissed = ref(false)
  const ios = ref(false)
  const standalone = ref(false)
  const helpOpen = ref(false)

  const installed = computed(
    () => standalone.value || ($pwa?.isPWAInstalled ?? false),
  )
  // Chromium fires `beforeinstallprompt` once the app is installable; iOS never
  // does, so it is the second case that earns a banner.
  const canPrompt = computed(() => $pwa?.showInstallPrompt ?? false)

  onMounted(() => {
    ios.value = isIosDevice(navigator.userAgent)
    standalone.value = isStandaloneDisplay(
      (query) => window.matchMedia(query).matches,
      (navigator as Navigator & { standalone?: boolean }).standalone,
    )
    dismissed.value = window.localStorage.getItem(DISMISS_KEY) === 'true'
    ready.value = true
  })

  // A waiting update owns the bottom of the screen; the install nudge returns
  // once that is settled.
  const showBanner = computed(
    () =>
      ready.value &&
      (canPrompt.value || ios.value) &&
      !installed.value &&
      !dismissed.value &&
      !($pwa?.needRefresh ?? false),
  )

  /** Install stays available from the menu while the app is not installed. */
  const showMenuEntry = computed(() => ready.value && !installed.value)

  const helpTitle = computed(() =>
    ios.value ? t('install.help.iosTitle') : t('install.help.title'),
  )

  const helpSteps = computed(() => {
    const keys = ios.value
      ? [
          'install.help.iosStep1',
          'install.help.iosStep2',
          'install.help.iosStep3',
        ]
      : ['install.help.step1', 'install.help.step2', 'install.help.step3']
    return keys.map((key) => t(key))
  })

  /** Native prompt where the browser offers one, otherwise the steps. */
  async function requestInstall() {
    if (installed.value) return
    const choice = await Promise.resolve($pwa?.install())
    // No native prompt was available: show the manual steps instead.
    if (!choice) helpOpen.value = true
  }

  function dismissBanner() {
    dismissed.value = true
    window.localStorage.setItem(DISMISS_KEY, 'true')
  }

  function closeHelp() {
    helpOpen.value = false
  }

  return {
    installed,
    showBanner,
    showMenuEntry,
    helpOpen,
    helpTitle,
    helpSteps,
    requestInstall,
    dismissBanner,
    closeHelp,
  }
}

/** Called once by the root; descendants share it through `usePwaInstall`. */
export function providePwaInstall(): PwaInstall {
  const state = createPwaInstall()
  provide(PWA_INSTALL_KEY, state)
  return state
}

export function usePwaInstall(): PwaInstall {
  return inject(PWA_INSTALL_KEY, null) ?? createPwaInstall()
}
