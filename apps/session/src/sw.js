// Offline support: serve the app shell from cache, refresh it in the background when online.
const CACHE = 'session-v1'
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  const key = e.request.mode === 'navigate' ? '/' : e.request
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key)
    const net = fetch(e.request).then(res => { if (res.ok) c.put(key, res.clone()); return res }).catch(() => hit)
    return hit || net
  }))
})
