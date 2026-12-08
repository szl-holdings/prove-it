/*
 * app-render.js — verdict rendering, evidence matrix, the verification runner, record boxes, step log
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
var state = App.state, $ = App.$, el = App.el, clone = App.clone,
    netCountSince = App.netCountSince;

/* ---------- verdict rendering ---------- */
function verdictChipClass(verdict) { return "verdict-chip v-" + verdict.replace(/[^A-Z_-]/g, ""); }

function describeBundle(b) {
  var parts = [];
  parts.push("receipt records: " + (b.envelopes ? b.envelopes.length : 0));
  if (Array.isArray(b.obligations)) parts.push("obligations: " + b.obligations.length);
  if (b.evidence) parts.push("evidence artifacts: " + Object.keys(b.evidence).length);
  var ack = b.sync && b.sync.remote_ack;
  parts.push("remote ack: " + (ack === true ? "yes" : "no"));
  return parts.join(" · ");
}

function renderResult(container, result, bundle, meta) {
  meta = meta || {};
  container.innerHTML = "";
  var chip = el("span", verdictChipClass(result.verdict), result.verdict);
  container.appendChild(chip);

  var note = el("p", "verdict-note", VERDICT_NOTES[result.verdict] || "");
  container.appendChild(note);

  var ul = el("ul", "legs");
  result.legs.forEach(function (lg) {
    var li = el("li");
    li.appendChild(el("span", "leg-id", lg.leg));
    li.appendChild(el("span", lg.ok ? "leg-ok" : "leg-bad", lg.ok ? "pass" : "fail-closed"));
    li.appendChild(el("span", "leg-detail", lg.detail));
    ul.appendChild(li);
  });
  container.appendChild(ul);

  if (bundle && result.verdict === "INCOMPLETE") {
    container.appendChild(renderEvidenceMatrix(bundle));
  }

  var engineText = "signature engine: " + (result.engine || "hash-only");
  container.appendChild(el("div", "engine-line", engineText));

  if (meta.net) {
    var line = el("div", "net-line");
    var strong = el("strong", null, String(meta.net.count));
    line.appendChild(strong);
    line.appendChild(document.createTextNode(
      " network requests during verification (" + meta.net.source + ")"));
    container.appendChild(line);
  }

  if (bundle && result.verdict !== "UNAVAILABLE") {
    var row = el("div", "actions");
    row.style.marginTop = "14px";
    var btn = el("button", "btn-ghost btn-small", "Download the Article 12 report for this run");
    btn.addEventListener("click", function () { App.exportReport(); });
    row.appendChild(btn);
    container.appendChild(row);
  }
}

function renderEvidenceMatrix(bundle) {
  var obligations = Array.isArray(bundle.obligations) ? bundle.obligations : [];
  var evidence = bundle.evidence || {};
  var table = el("table", "matrix");
  var head = el("tr");
  ["declared obligation", "evidence present", "state"].forEach(function (h) {
    head.appendChild(el("th", null, h));
  });
  table.appendChild(head);
  obligations.forEach(function (o) {
    var tr = el("tr");
    tr.appendChild(el("td", null, o));
    tr.appendChild(el("td", null, evidence[o] ? "hash-matched artifact" : "—"));
    var td = el("td");
    td.appendChild(el("span", evidence[o] ? "chip ok" : "chip missing",
      evidence[o] ? "satisfied" : "missing → INCOMPLETE"));
    tr.appendChild(td);
    table.appendChild(tr);
  });
  return table;
}

var VERDICT_NOTES = {
  "VERIFIED": "Every check passed: signature, structure, action-record rules, hash chain, evidence obligations, and durability acknowledgment.",
  "MISMATCH": "The bundle does not match its own claims. The failing check above names what broke and where.",
  "INCOMPLETE": "Missing evidence. Integrity checks may all pass — completeness is a separate, harder gate, and it failed.",
  "PENDING_SYNC": "Local durability only: remote replication has not acknowledged. This state never renders as synced.",
  "UNSIGNED-LOCAL": "No persistent signer exists yet, so integrity is hash-checked only. Honest, structural, computed — never asserted.",
  "UNAVAILABLE": "The bundle could not be read. Malformed is not forged: the run stops at the structural check."
};

function bundleCarriesOnlyDemoSigs(b) {
  if (!b || !Array.isArray(b.envelopes)) return false;
  var any = false;
  for (var i = 0; i < b.envelopes.length; i++) {
    var sigs = b.envelopes[i].signatures;
    if (!Array.isArray(sigs)) return false;
    for (var s = 0; s < sigs.length; s++) {
      any = true;
      if (!sigs[s] || sigs[s].keyid !== "DEMO-KEY-UNTRUSTED") return false;
    }
  }
  return any;
}

/* ---------- verification runner ---------- */
function runVerification(bundle, label, container) {
  var runId = ++state.verifyRun;
  var t0 = Date.now();
  var engineLabel = state.engineInfo ? state.engineInfo.engineLabel : "hash-only (no signature engine)";
  var opts = { engineInfo: state.engineInfo || undefined, engineLabel: engineLabel };
  if (state.demoKey && bundleCarriesOnlyDemoSigs(bundle)) {
    opts.trustedKey = { public_key_hex: state.demoKey.public_key_hex };
  }

  return V.verifyBundle(clone(bundle), opts).then(function (result) {
    if (runId !== state.verifyRun) return result; // superseded
    return netCountSince(t0).then(function (net) {
      state.lastResult = result; state.lastBundle = clone(bundle); state.lastLabel = label;
      if (result.verdict !== "UNAVAILABLE") state.lastStructured = { result: result, bundle: clone(bundle), label: label };
      renderResult(container, result, bundle, { net: net });
      return result;
    });
  });
}

function recordBox(obj) { return el("div", "record-box", JSON.stringify(obj, null, 2)); }
function log(line) {
  var box = $("step-log");
  box.hidden = false;
  box.appendChild(el("div", null, "[" + new Date().toISOString() + "] " + line));
  return Promise.resolve();
}

App.describeBundle = describeBundle; App.renderResult = renderResult;
App.renderEvidenceMatrix = renderEvidenceMatrix;
App.runVerification = runVerification;
App.bundleCarriesOnlyDemoSigs = bundleCarriesOnlyDemoSigs;
App.recordBox = recordBox; App.log = log;

})();
