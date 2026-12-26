(function () {
  "use strict";

  var CACHE_NAME = "mishima-surf-v1";
  var LOCAL_ASSETS = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./css/styles.css",
    "./js/astro.js",
    "./js/scoring.js",
    "./js/api.js",
    "./js/charts.js",
    "./js/app.js",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
  ];

  self.addEventListener("install", function (event) {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.addAll(LOCAL_ASSETS);
      }).then(function () {
        return self.skipWaiting();
      })
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(
          keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) {
            return caches.delete(k);
          })
        );
      }).then(function () {
        return self.clients.claim();
      })
    );
  });

  self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (req.method !== "GET") return;
    var url = new URL(req.url);

    // 外部API（Open-Meteo等）はネットワーク優先
    if (url.origin !== self.location.origin) {
      event.respondWith(
        fetch(req).catch(function () {
          return new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" }
          });
        })
      );
      return;
    }

    // ローカルアセットはキャッシュ優先（バックグラウンド更新あり）
    event.respondWith(
      caches.match(req).then(function (cached) {
        var fetchPromise = fetch(req).then(function (resp) {
          if (resp && resp.status === 200) {
            var copy = resp.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return resp;
        }).catch(function () {
          return cached;
        });
        return cached || fetchPromise;
      })
    );
  });
})();
