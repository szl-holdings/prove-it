/*
 * app-tour-steps-2.js — guided tour steps 8-13 (chain break, missing evidence, durability checkpoint, malformed, trust anchor, report)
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
var state = App.state, el = App.el, log = App.log,
    loadFixture = App.loadFixture, runVerification = App.runVerification;

App.tourSteps2 = [
  { title: "Break the hash chain",
    narration: "Now corrupt the declared chain list itself. The check must name the position of the break.",
    cta: "Corrupt chain and verify",
    run: function (out) {
      return loadFixture("valid_bundle.json").then(function (b) {
        b.chain_digests = ["0000000000000000000000000000000000000000000000000000000000000000"];
        var slot = el("div"); out.appendChild(slot);
        return runVerification(b, "corrupted chain", slot).then(function (r) {
          return log("step 08 — corrupted chain verdict: " + r.verdict);
        });
      });
    } },
  { title: "Remove one piece of evidence",
    narration: "Every integrity check still passes. The verdict must be INCOMPLETE anyway: missing evidence never passes.",
    cta: "Remove evidence and verify",
    run: function (out) {
      return loadFixture("missing_evidence_bundle.json").then(function (b) {
        var slot = el("div"); out.appendChild(slot);
        return runVerification(b, "missing_evidence_bundle", slot).then(function (r) {
          return log("step 09 — missing-evidence verdict: " + r.verdict);
        });
      });
    } },
  { title: "Watch the durability checkpoint",
    narration: "No remote acknowledgment exists. A signed, complete bundle in this state reads PENDING_SYNC — never silently synced.",
    cta: "Demonstrate with an untrusted demo key",
    run: function (out) {
      if (!state.engineInfo) {
        out.appendChild(el("p", "verdict-note",
          "No signature engine in this browser, so the signed demonstration cannot run. The checkpoint still renders in every leg list above as the sync line."));
        return log("step 10 — durability checkpoint shown (no engine for signed demo)");
      }
      return loadFixture("valid_bundle.json").then(function (b) {
        return V.demoGenerateKey(state.engineInfo).then(function (key) {
          state.demoKey = key;
          App.updateDemoKeyLine();
          return V.demoSign(b, key, state.engineInfo);
        }).then(function (signed) {
          var slot = el("div"); out.appendChild(slot);
          return runVerification(signed, "demo-key signed, no remote ack", slot).then(function (r) {
            return log("step 10 — signed demo bundle verdict: " + r.verdict + " (key DEMO-KEY-UNTRUSTED)");
          });
        });
      });
    } },
  { title: "Malform the bundle",
    narration: "Truncated content stops the run at the first check. Malformed is not forged: the verdict is UNAVAILABLE.",
    cta: "Malform and verify",
    run: function (out) {
      return loadFixture("malformed_bundle.json").then(function (b) {
        var slot = el("div"); out.appendChild(slot);
        return runVerification(b, "malformed_bundle", slot).then(function (r) {
          return log("step 11 — malformed bundle verdict: " + r.verdict);
        });
      });
    } },
  { title: "Inspect the trust anchor",
    narration: "You trust that this page served you the real signing key. Check it through three independent channels.",
    cta: "Show the trust anchor",
    run: function (out) {
      document.getElementById("trust-anchor").scrollIntoView({ behavior: "smooth", block: "start" });
      var det = document.querySelector("details.anchor");
      if (det) det.open = true;
      return log("step 12 — trust anchor inspected (three-channel check)");
    } },
  { title: "Export the conformance report",
    narration: "One click builds the Article 12 logging conformance profile report: every field pass, incomplete, or unknown.",
    cta: "Download the report",
    run: function (out) { return App.exportReport().then(function (name) { return log("step 13 — report exported: " + name); }); } }
];

})();
