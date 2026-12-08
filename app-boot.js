/*
 * app-boot.js — hero buttons, Article 12 report export, opening modal, permalink params, page boot
 *
 * Prove It UI module, split from the monolithic index.html inline script
 * (reference/index_monolith.html). Shared UI state crosses files ONLY
 * through window.ProveItApp; forward references are late-bound as
 * App.<name>. Behavior is unchanged.
 */
(function () {
"use strict";
var App = window.ProveItApp = window.ProveItApp || {};
var V = window.SZLVerifier, A12 = window.Article12;
var state = App.state, $ = App.$, el = App.el, clone = App.clone,
    loadFixture = App.loadFixture, runVerification = App.runVerification,
    initEngine = App.initEngine, renderRail = App.renderRail,
    startGuided = App.startGuided, switchMode = App.switchMode,
    setSandboxBundle = App.setSandboxBundle;

/* ---------- hero ---------- */
function heroVerify() {
  var name = state.tampered ? "tampered_bundle.json" : "valid_bundle.json";
  loadFixture(name).then(function (b) {
    return runVerification(b, name.replace(/\.json$/, ""), $("hero-result"));
  }).catch(function (e) {
    $("hero-result").innerHTML = "";
    var p = el("p", "verdict-note", String(e.message || e));
    $("hero-result").appendChild(p);
  });
}
$("hero-verify").addEventListener("click", heroVerify);
$("hero-tamper").addEventListener("click", function () {
  state.tampered = !state.tampered;
  this.textContent = state.tampered ? "Restore the original byte" : "Tamper: flip one byte";
  heroVerify();
});
$("hero-tour").addEventListener("click", function () { startGuided(); });

/* ---------- Article 12 export ---------- */
function exportReport() {
  var have = state.lastStructured;
  var ready = have ? Promise.resolve(have)
    : loadFixture("valid_bundle.json").then(function (b) {
        return V.verifyBundle(clone(b), {
          engineInfo: state.engineInfo || undefined,
          engineLabel: state.engineInfo ? state.engineInfo.engineLabel : "hash-only (no signature engine)"
        }).then(function (r) { return { result: r, bundle: b, label: "valid_bundle" }; });
      });
  return ready.then(function (h) {
    var report = A12.buildReport(h.bundle, h.result, { label: h.label });
    A12.download(report, "article12_conformance_report.json");
    $("a12-hint").textContent = "Report downloaded from: " + h.label + " · verdict carried: " + h.result.verdict;
    return "article12_conformance_report.json";
  });
}
$("a12-export").addEventListener("click", function () { exportReport(); });

/* ---------- modal ---------- */
$("modal-begin").addEventListener("click", function () { $("tour-modal").hidden = true; startGuided(); });
$("modal-sandbox").addEventListener("click", function () { $("tour-modal").hidden = true; switchMode("sandbox"); });
$("modal-close").addEventListener("click", function () { $("tour-modal").hidden = true; heroVerify(); });

/* ---------- permalink params ---------- */
function applyParams() {
  var p = new URLSearchParams(location.search);
  if (p.has("bundle")) {
    try {
      var b64 = p.get("bundle").replace(/-/g, "+").replace(/_/g, "/");
      var json = decodeURIComponent(escape(atob(b64)));
      var b = JSON.parse(json);
      switchMode("sandbox");
      setSandboxBundle(b, "permalink bundle");
      $("sb-verify").click();
    } catch (e) {
      switchMode("sandbox");
      $("sb-preview").textContent = "permalink bundle was not decodable: " + e.message;
    }
  } else if (p.has("sandbox")) {
    switchMode("sandbox");
  } else {
    $("tour-modal").hidden = false;
  }
}

/* ---------- boot ---------- */
renderRail();
initEngine();
loadFixture("valid_bundle.json").then(function (b) {
  if (!$("sb-text").value) setSandboxBundle(b, "valid_bundle.json");
}).catch(function () {});

App.exportReport = exportReport;

})();
