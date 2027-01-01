// specs/web/spec.md — Offline. Pulled in by the generated service worker with
// importScripts, so it needs no bundler and no extra dependency. Plain code, no
// workbox globals.
//
// Pages are server-rendered, so there is no page HTML in the precache. When a
// navigation cannot reach the network (offline, or slower than SHELL_AFTER_MS)
// answer with the prerendered client-only app shell instead; the app then boots
// on the address that was asked for and renders that route from the device cache.
// Workbox precaches the prerendered page under its clean URL.
const SHELL = '/__shell'
const SHELL_AFTER_MS = 4000

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode !== 'navigate') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  event.respondWith(navigate(request))
})

async function navigate(request) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SHELL_AFTER_MS)
  try {
    return await fetch(request, { signal: controller.signal })
  } catch {
    // The precache keys carry a revision query, so match without it.
    const shell = await caches.match(SHELL, { ignoreSearch: true })
    return shell ?? Response.error()
  } finally {
    clearTimeout(timer)
  }
}

// A first install has no earlier worker to hand over from, so take the open
// page at once: the first visit can already be cached and answered offline.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// Drawings are cached first under a fixed name, so one that was redrawn has to be let go.
const REDRAWN = ['/patterns/tenunan-dark.webp', '/patterns/thumb-tenunan-dark.webp']
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches.open('lazy-assets').then((cache) => Promise.all(REDRAWN.map((path) => cache.delete(path)))),
  ),
)
