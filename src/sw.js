// Offline support. The build replaces __BUILD_ID__, so every release starts a fresh cache.
const CACHE = 'markdown-viewer-__BUILD_ID__'

const isOurs = (url) => url.startsWith(self.registration.scope)

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith('markdown-viewer-') && name !== CACHE).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  const urls = event.data && event.data.cache
  if (!Array.isArray(urls)) return
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await Promise.all([...new Set(urls)].filter(isOurs).map(async (url) => {
      if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url).catch(() => undefined)
    }))
  })())
})

async function fetchAndStore(request) {
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !isOurs(request.url)) return
  // Built files have a content hash in their name, so a cached copy is never out of date.
  if (request.url.includes('/assets/')) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((cached) => cached ?? fetchAndStore(request)))
    return
  }
  // Everything else prefers the network, and falls back to the last copy when offline.
  event.respondWith(fetchAndStore(request).catch(async () => {
    const cached = await caches.match(request, { ignoreSearch: true, ignoreVary: true })
    if (cached) return cached
    if (request.mode === 'navigate') return (await caches.match(self.registration.scope, { ignoreVary: true })) ?? Response.error()
    return Response.error()
  }))
})
