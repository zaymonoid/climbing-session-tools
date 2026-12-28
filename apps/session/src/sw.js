// Offline support. Each build is cached whole under its own version and never changed afterwards,
// so the files on a phone always belong together. A new version installs in the background and
// takes over the next time the app is opened from closed.
const VERSION = 'dev' // replaced with a hash of src by build.js
const CACHE = `session-${VERSION}`
const CDN = 'https://esm.sh'
const JOTAI = ['vanilla.mjs', 'vanilla/internals.mjs', 'vanilla/utils.mjs'].map(
  (f) => `${CDN}/jotai@3.1.1/es2022/${f}`,
)
const SHELL = [
  '/',
  '/main.js',
  '/effects.js',
  '/state.js',
  '/storage.js',
  '/session.js',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
]

self.addEventListener('install', (e) => {
  // Skip the browser's own cache, which could hand back a file from the previous release.
  const fresh = SHELL.map((url) => new Request(url, { cache: 'reload' }))
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...fresh, ...JOTAI])))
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
  if (VERSION === 'dev' || e.request.method !== 'GET') return
  if (![location.origin, CDN].includes(new URL(e.request.url).origin)) return
  const ignoreSearch = e.request.mode === 'navigate'
  e.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(e.request, { ignoreSearch }))
      .then((hit) => hit || fetch(e.request)),
  )
})
