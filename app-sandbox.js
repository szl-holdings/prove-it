/*
 * app-sandbox.js — sandbox mode: example-bundle buttons, editor wiring, byte flip, demo signing, remote-ack toggle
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
var state = App.state, $ = App.$, el = App.el,
    loadFixture = App.loadFixture, describeBundle = App.describeBundle,
    runVerification = App.runVerification, bundleCarriesOnlyDemoSigs = App.bundleCarriesOnlyDemoSigs;

/* ---------- sandbox ---------- */
function switchMode(which) {
  var guided = which === "guided";
  $("mode-guided").hidden = !guided;
  $("mode-sandbox").hidden = guided;
  $("tab-guided").classList.toggle("active", guided);
  $("tab-sandbox").classList.toggle("active", !guided);
}
$("tab-guided").addEventListener("click", function () { switchMode("guided"); });
$("tab-sandbox").addEventListener("click", function () { switchMode("sandbox"); });

function sandboxBundle() {
  var txt = $("sb-text").value.trim();
  if (!txt) throw new Error("paste or load a bundle first");
  return JSON.parse(txt);
}
function setSandboxBundle(b, label) {
  $("sb-text").value = JSON.stringify(b, null, 2);
  $("sb-ack").checked = !!(b.sync && b.sync.remote_ack === true);
  $("sb-preview").textContent = label + " — " + describeBundle(b);
}

/* Example-bundle buttons render from data into the static
#sb-fix row (the buttons are inert without JS, so they are built here). */
var FIXTURE_BUTTONS = [
  ["valid_bundle.json", "Valid"],
  ["tampered_bundle.json", "One byte tampered"],
  ["missing_evidence_bundle.json", "Evidence removed"],
  ["malformed_bundle.json", "Malformed"]
];
FIXTURE_BUTTONS.forEach(function (pair) {
  var btn = el("button", "btn-ghost btn-small", pair[1]);
  btn.setAttribute("data-fixture", pair[0]);
  $("sb-fix").appendChild(btn);
});

Array.prototype.forEach.call(document.querySelectorAll("[data-fixture]"), function (btn) {
  btn.addEventListener("click", function () {
    loadFixture(btn.getAttribute("data-fixture")).then(function (b) {
      setSandboxBundle(b, btn.getAttribute("data-fixture"));
    }).catch(function (e) {
      $("sb-preview").textContent = String(e.message || e);
    });
  });
});

$("sb-file").addEventListener("change", function () {
  var f = this.files && this.files[0];
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    $("sb-text").value = String(rd.result || "");
    $("sb-preview").textContent = f.name + " loaded — press Verify";
  };
  rd.readAsText(f);
});
$("sb-verify").addEventListener("click", function () {
  try {
    var b = sandboxBundle();
    runVerification(b, "sandbox bundle", $("sb-result"));
  } catch (e) {
    $("sb-result").innerHTML = "";
    $("sb-result").appendChild(el("p", "verdict-note", "Not parseable as a bundle: " + e.message));
  }
});
$("sb-flip").addEventListener("click", function () {
  try {
    var b = sandboxBundle();
    var t = V.demoTamper(b);
    if (!t) {
      $("sb-preview").textContent = "no demo tamper anchor found in this bundle — edit the JSON by hand instead";
      return;
    }
    setSandboxBundle(t, "one byte flipped (live)");
  } catch (e) {
    $("sb-preview").textContent = "Not parseable: " + e.message;
  }
});
$("sb-sign").addEventListener("click", function () {
  if (!state.engineInfo) {
    $("sb-keyline").textContent = "no signature engine available in this browser";
    return;
  }
  try {
    var b = sandboxBundle();
    var have = state.demoKey ? Promise.resolve(state.demoKey) : V.demoGenerateKey(state.engineInfo);
    have.then(function (key) {
      state.demoKey = key;
      updateDemoKeyLine();
      return V.demoSign(b, key, state.engineInfo);
    }).then(function (signed) {
      setSandboxBundle(signed, "signed with DEMO-KEY-UNTRUSTED");
    });
  } catch (e) {
    $("sb-keyline").textContent = "Not parseable: " + e.message;
  }
});
$("sb-ack").addEventListener("change", function () {
  try {
    var b = sandboxBundle();
    b.sync = b.sync || {};
    b.sync.remote_ack = this.checked ? true : null;
    setSandboxBundle(b, "remote acknowledgment " + (this.checked ? "claimed" : "removed"));
  } catch (e) {
    this.checked = !this.checked;
  }
});

function updateDemoKeyLine() {
  if (!state.demoKey) return;
  var fp = V.sha256Hex(V.hexDecode(state.demoKey.public_key_hex)).slice(0, 24);
  var line = "demo session key: " + state.demoKey.keyid + " · fingerprint sha256:" + fp + "… · minted in this tab, never persisted";
  $("sb-keyline").textContent = line;
  $("demo-key-status").textContent = line;
}

App.switchMode = switchMode; App.setSandboxBundle = setSandboxBundle;
App.updateDemoKeyLine = updateDemoKeyLine;

})();
