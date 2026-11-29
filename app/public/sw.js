// Service worker de MecaniApp: un programa que el navegador ejecuta "detrás" de la página.
// Hace tres cosas:
//   1. Guarda una copia de la app (HTML, JS, CSS, íconos) para que abra rápido, incluso con mala señal.
//   2. NUNCA guarda los datos de Supabase ni los mapas: esos siempre se piden en vivo a internet,
//      para que nadie vea una solicitud o un estado viejo.
//   3. Recibe los AVISOS PUSH del mecánico (nueva solicitud cerca), aunque la app esté cerrada.
// Si cambias este archivo, sube el número de versión para que los celulares tomen la nueva copia.
const CACHE = 'mecaniapp-v2' // v2: avisos push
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

// 4. AVISO PUSH: llega desde la Edge Function "notify-mechanics" (Supabase).
//    El sistema operativo lo muestra con su sonido y vibración, aunque la app esté cerrada.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'MecaniApp'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Tienes una nueva solicitud de auxilio cerca.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag, // una sola notificación por solicitud
      renotify: true, // si se repite, vuelve a sonar
      requireInteraction: true, // queda en pantalla hasta que el mecánico la toque o la descarte
      vibrate: [300, 150, 300, 150, 300], // vibra 3 veces (Android)
      data: { url: data.url || '/mecanico' },
    }),
  )
})

// 5. TOCAR EL AVISO: abre la solicitud. Si la app ya está abierta, la reutiliza en vez de abrir otra.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/mecanico'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin)
      if (open) {
        open.focus()
        return open.navigate(url)
      }
      return self.clients.openWindow(url)
    }),
  )
})
