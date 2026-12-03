// Monetag advertising service worker is TEMPORARILY PAUSED during Google AdSense review.
// Original Monetag configuration preserved below for immediate restoration when needed:
//
// self.options = {
//     "domain": "3nbf4.com",
//     "zoneId": 12381006
// }
// self.lary = ""
// importScripts('https://3nbf4.com/act/files/service-worker.min.js?r=sw')

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    self.clients.claim().then(function () {
      if (self.registration && typeof self.registration.unregister === 'function') {
        return self.registration.unregister().catch(function () {});
      }
      return undefined;
    })
  );
});
