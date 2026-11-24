// Service worker de MecaniApp: un programa que el navegador ejecuta "detrás" de la página.
// Hace dos cosas:
//   1. Guarda una copia de la app (HTML, JS, CSS, íconos) para que abra rápido, incluso con mala señal.
//   2. NUNCA guarda los datos de Supabase ni los mapas: esos siempre se piden en vivo a internet,
//      para que nadie vea una solicitud o un estado viejo.
// Si cambias este archivo, sube el número de versión para que los celulares tomen la nueva copia.
const CACHE = 'mecaniapp-v1'
const APP_SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

// 1. INSTALACIÓN: guardar lo mínimo para arrancar la app.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting() // activarse sin esperar a que se cierren las pestañas viejas
})

// 2. ACTIVACIÓN: borrar copias de versiones anteriores.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  )
  self.clients.claim()
})

// 3. CADA PEDIDO de la página pasa por aquí.
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)

  // Solo GET de nuestro propio sitio. Supabase, mapas y Google van directo a internet.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Páginas (/login, /cliente, ...): primero internet; si no hay señal, la copia guardada.
  // Todas las rutas usan el mismo index.html, por eso se guarda como "/".
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put('/', copy))
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // Archivos de /assets/ (JS y CSS): su nombre cambia con cada versión (ej. index-DtFRyuJU.js),
  // así que si ya está guardado nunca está desactualizado: primero la copia, si no, internet.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
            return response
          }),
      ),
    )
  }
})
