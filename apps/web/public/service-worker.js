// specs/web/spec.md — Offline. The app that lived at this address until 4.0.0
// kept itself on the device with a worker of this name, and would go on showing
// its own copy for ever. Its next check for an update finds this one instead: it
// drops that copy, removes itself and opens the page again from the network. The
// app itself registers `/sw.js` and never uses this file. Keep it: a phone may
// come back after years.
const OLD_CACHES = 'waktu-sembahyang-brunei-vue'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(retire())
})

async function retire() {
  const names = await caches.keys()
  await Promise.all(
    names.filter((name) => name.startsWith(OLD_CACHES)).map((name) => caches.delete(name)),
  )
  await self.registration.unregister()
  const pages = await self.clients.matchAll({ type: 'window' })
  for (const page of pages) page.navigate(page.url)
}
