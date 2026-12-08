// VIZRA Legacy Service Worker Cleanup & Unregistration Script.
// Unregisters any previously installed service worker and purges legacy caches.

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    Promise.all([
      self.caches
        ? self.caches
            .keys()
            .then(function (keys) {
              return Promise.all(
                keys.map(function (key) {
                  return self.caches.delete(key);
                })
              );
            })
            .catch(function () {})
        : Promise.resolve(),
      self.clients.claim().then(function () {
        if (self.registration && typeof self.registration.unregister === 'function') {
          return self.registration.unregister().catch(function () {});
        }
        return undefined;
      }),
    ])
  );
});
