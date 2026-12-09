// Loaded by the installed Workbox service worker.
self.addEventListener('push', (event) => {
  let id = ''
  try {
    id = event.data?.json()?.id ?? ''
  } catch {
    /* Generic notice for empty data. */
  }
  event.waitUntil(
    self.registration.showNotification('Diego', {
      body: 'Tienes un recordatorio programado.',
      icon: '/icon-192.png',
      tag: 'diego-' + id,
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const app = windows.find((w) => new URL(w.url).origin === self.location.origin)
      return app ? app.focus() : self.clients.openWindow('/')
    })(),
  )
})
