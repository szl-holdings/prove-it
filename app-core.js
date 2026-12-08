/*
 * app-core.js — shared state, DOM helpers, fixture loading, service-worker bridge, engine detection, simulated offline
 *
 * Prove It UI module, split from the monolithic index.html inline script
 * (reference/index_monolith.html). Shared UI state crosses files ONLY
 * through window.ProveItApp; forward references are late-bound as
 * App.<name>. Behavior is unchanged.
 */
(function () {
"use strict";
var App = window.ProveItApp = window.ProveItApp || {};
var V = window.SZLVerifier;

var state = {
  engineInfo: null, engineError: null,
  demoKey: null,
  lastResult: null, lastBundle: null, lastLabel: null,
  lastStructured: null, // last non-UNAVAILABLE run, for report export
  fixtures: {},
  guided: { active: false, idx: -1 },
  tampered: false,
  verifyRun: 0
};

function $(id) { return document.getElementById(id); }
function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function downloadJson(obj, filename) {
  var blob = new Blob([JSON.stringify(obj, null, 2) + "\n"], { type: "application/json" });
  var url = URL.createObjectURL(blob);
  var a = el("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 0);
}

/* ---------- fixtures ---------- */
function loadFixture(name) {
  if (state.fixtures[name]) return Promise.resolve(clone(state.fixtures[name]));
  return fetch("fixtures/" + name).then(function (r) {
    if (!r.ok) throw new Error("could not load " + name + " (serve this page over a static host)");
    return r.json();
  }).then(function (b) { state.fixtures[name] = b; return clone(b); });
}

/* ---------- service worker: request counter + simulated offline ---------- */
var swReady = null;
if ("serviceWorker" in navigator) {
  swReady = navigator.serviceWorker.register("sw.js")
    .then(function () { return navigator.serviceWorker.ready; })
    .catch(function () { return null; });
}
function swMessage(msg, timeoutMs) {
  return Promise.resolve(swReady).then(function (reg) {
    if (!reg || !navigator.serviceWorker.controller) return null;
    return new Promise(function (resolve) {
      var ch = new MessageChannel();
      var done = false;
      ch.port1.onmessage = function (e) { if (!done) { done = true; resolve(e.data); } };
      setTimeout(function () { if (!done) { done = true; resolve(null); } }, timeoutMs || 800);
      navigator.serviceWorker.controller.postMessage(msg, [ch.port2]);
    });
  });
}
function netCountSince(t0) {
  return swMessage({ type: "GET_COUNT_SINCE", since: t0 }).then(function (resp) {
    if (resp && typeof resp.count === "number") return { source: "service worker", count: resp.count };
    // Fallback: Performance API resource entries (first-party proof, honestly labeled)
    var n = 0;
    try {
      var t = performance.now() - (Date.now() - t0);
      performance.getEntriesByType("resource").forEach(function (r) {
        if (r.startTime >= t) n++;
      });
    } catch (e) { return { source: "unavailable", count: null }; }
    return { source: "Performance API (service worker not controlling this tab)", count: n };
  });
}

/* ---------- engine detection + banner ---------- */
function initEngine() {
  return V.detectEngine().then(function (info) {
    state.engineInfo = info;
    if (info.fallback) {
      var b = el("div", "banner",
        "Fallback signature engine in use: " + info.engineLabel +
        ". The browser's native primitive was unavailable; this verification ran on integrity-pinned (sha256), independently audited JavaScript.");
      $("engine-banner-slot").appendChild(b);
    }
    return info;
  }).catch(function (err) {
    state.engineError = String(err && err.message || err);
    var b = el("div", "banner",
      "No signature engine available in this browser. Hash-only integrity checks still run; " +
      "the signature check is honestly reported as not evaluated.");
    $("engine-banner-slot").appendChild(b);
    return null;
  });
}

/* ---------- offline simulation ---------- */
function armOffline() {
  return swMessage({ type: "ARM_OFFLINE" }).then(function (resp) {
    var armed = !!(resp && resp.type === "OFFLINE_ARMED");
    setOfflineUi(armed);
    return armed
      ? "simulated offline armed (service worker); pull the plug for the real thing"
      : "service worker not controlling this tab — disconnect the network for the real test";
  });
}
function disarmOffline() {
  return swMessage({ type: "DISARM_OFFLINE" }).then(function () { setOfflineUi(false); });
}
function setOfflineUi(armed) {
  $("offline-state").textContent = "offline simulation: " + (armed ? "ARMED (network calls blocked)" : "disarmed");
  $("sb-arm").disabled = armed;
  $("sb-disarm").disabled = !armed;
}
$("sb-arm").addEventListener("click", function () { armOffline(); });
$("sb-disarm").addEventListener("click", function () { disarmOffline(); });

App.state = state;
App.$ = $; App.el = el; App.clone = clone; App.downloadJson = downloadJson;
App.loadFixture = loadFixture; App.swMessage = swMessage;
App.netCountSince = netCountSince; App.initEngine = initEngine;
App.armOffline = armOffline; App.disarmOffline = disarmOffline;
App.setOfflineUi = setOfflineUi;

})();
