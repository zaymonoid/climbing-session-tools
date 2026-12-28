// Offline support: serve the app shell from cache, refresh it in the background when online.
// Bump CACHE when adding a file or changing the Jotai version. JOTAI must list every file index.html's import map leads to.
const CACHE = 'session-v3'
const CDN = 'https://esm.sh'
const JOTAI = ['vanilla.mjs', 'vanilla/internals.mjs', 'vanilla/utils.mjs'].map(
  (f) => `${CDN}/jotai@3.1.1/es2022/${f}`,
)
const SHELL = [
  '/',
  '/main.js',
  '/state.js',
  '/session.js',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  ...JOTAI,
]

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || ![location.origin, CDN].includes(new URL(e.request.url).origin))
    return
  const key = e.request.mode === 'navigate' ? '/' : e.request
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(key)
      const net = fetch(e.request)
        .then((res) => {
          if (res.ok) c.put(key, res.clone())
          return res
        })
        .catch(() => hit)
      return hit || net
    }),
  )
})
