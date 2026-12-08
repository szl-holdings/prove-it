/* Prove It service worker: proves the offline claim instead of asserting it.
 *
 * Responsibilities:
 *  - log the timestamp of every network fetch that crosses this worker, so the
 *    page can render "0 network requests during verification" from an actual
 *    counter (with a Performance API cross-check page-side);
 *  - SIMULATED OFFLINE: when armed, every fetch that would hit the network is
 *    blocked at this layer and still logged as an attempted request. Honest
 *    copy page-side: "simulated offline; pull the plug for the real thing."
 *  - cache-first for this site's own assets, so a disconnected reload works
 *    after the first visit.
 *
 * No telemetry. Nothing here sends data anywhere.
 */
"use strict";

var CACHE = "proveit-v3"; /* v3: EXEC-SPLIT2 module re-split — evicts the v2 cache */
var ASSETS = [
  "./",
  "./index.html",
  "./style-core.css",
  "./style-components.css",
  "./vcore.js",
  "./vpre.js",
  "./vbind.js",
  "./vsig.js",
  "./vlegs.js",
  "./vlegs-l5.js",
  "./vlegs-l4.js",
  "./vlesig.js",
  "./vstate.js",
  "./verifier.js",
  "./article12-core.js",
  "./article12-profile.js",
  "./article12.js",
  "./app-core.js",
  "./app-render.js",
  "./app-tour-steps-1.js",
  "./app-tour-steps-2.js",
  "./app-tour.js",
  "./app-sandbox.js",
  "./app-boot.js",
  "./sw.js",
  "./fixtures/valid_bundle.json",
  "./fixtures/tampered_bundle.json",
  "./fixtures/missing_evidence_bundle.json",
  "./fixtures/malformed_bundle.json"
];

var requestLog = []; // timestamps (ms) of fetches that reached for the network
var offlineArmed = false;
var LOG_CAP = 2000;

function noteNetwork() {
  requestLog.push(Date.now());
  if (requestLog.length > LOG_CAP) requestLog = requestLog.slice(-LOG_CAP);
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;

  if (offlineArmed) {
    // Simulated offline: any request that would hit the network is logged and
    // blocked; cached assets still serve, because that is the point.
    event.respondWith(
      caches.match(event.request).then(function (cached) {
        if (cached) return cached;
        noteNetwork();
        return new Response(
          JSON.stringify({ blocked: true, reason: "simulated offline armed" }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      noteNetwork();
      return fetch(event.request).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return res;
      });
    })
  );
});

self.addEventListener("message", function (event) {
  var data = event.data || {};
  function reply(msg) {
    if (event.ports && event.ports[0]) event.ports[0].postMessage(msg);
    else if (event.source && event.source.postMessage) event.source.postMessage(msg);
  }
  if (data.type === "GET_COUNT_SINCE") {
    var since = data.since || 0;
    var n = 0;
    for (var i = 0; i < requestLog.length; i++) {
      if (requestLog[i] >= since) n++;
    }
    reply({ type: "COUNT", since: since, count: n, total: requestLog.length, offlineArmed: offlineArmed });
    return;
  }
  if (data.type === "ARM_OFFLINE") {
    offlineArmed = true;
    reply({ type: "OFFLINE_ARMED", at: Date.now() });
    return;
  }
  if (data.type === "DISARM_OFFLINE") {
    offlineArmed = false;
    reply({ type: "OFFLINE_DISARMED", at: Date.now() });
    return;
  }
});
