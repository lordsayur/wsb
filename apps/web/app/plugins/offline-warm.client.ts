// specs/web/spec.md — Offline. A page that boots from the app shell has no
// server payload, so it fetches its locale's messages from `/_i18n` at runtime;
// a server-rendered visit never does. Fetch every locale once the service worker
// controls the page, so its cache-first rule has them before the network goes.
export default defineNuxtPlugin((nuxtApp) => {
  if (!('serviceWorker' in navigator)) return
  nuxtApp.hook('app:mounted', () => void warm(nuxtApp.$i18n))
})

async function warm(i18n: ReturnType<typeof useNuxtApp>['$i18n']) {
  await navigator.serviceWorker.ready
  if (!navigator.serviceWorker.controller) {
    // `clients.claim()` lands just after activation.
    await new Promise<void>((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
      setTimeout(resolve, 3000)
    })
  }
  for (const entry of i18n.locales.value) {
    const code = typeof entry === 'string' ? entry : entry.code
    try {
      await i18n.loadLocaleMessages(code)
    } catch {
      // Offline or blocked: the next visit tries again.
    }
  }
}
