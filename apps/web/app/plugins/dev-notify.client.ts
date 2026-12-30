// Dev only. An iPhone notifies through a service worker, and dev builds none
// (nuxt.config.ts serves this empty one).
export default defineNuxtPlugin(() => {
  if (!import.meta.dev || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/_nuxt/dev-notify-sw.js', { scope: '/' }).catch(() => {})
})
