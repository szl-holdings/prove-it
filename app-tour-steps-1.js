/*
 * app-tour-steps-1.js — guided tour steps 1-7 (run, denial, approval, download, offline, verify, one-byte tamper)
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
var state = App.state, el = App.el, recordBox = App.recordBox, log = App.log,
    loadFixture = App.loadFixture, downloadJson = App.downloadJson,
    describeBundle = App.describeBundle, armOffline = App.armOffline,
    runVerification = App.runVerification;

App.tourSteps1 = [
  { title: "Run a governed action",
    narration: "The default is deny. A policy authority checks every agent action before anything executes.",
    cta: "Run the action",
    run: function (out) {
      out.appendChild(recordBox({
        action: "db.delete_rows",
        requested_by: "a11oy-demo-agent",
        decision: "DENY",
        reason: "no human approval on file for an irreversible-class action"
      }));
      return log("step 01 — action evaluated: DENY (default-deny)");
    } },
  { title: "Read the denial",
    narration: "Denials are auditable events, not silent blocks. The denial record is part of the evidence.",
    cta: "Show the denial record",
    run: function (out) {
      out.appendChild(recordBox({
        record: "denial",
        decision_by: "policy authority (demo rule set)",
        recorded: true,
        note: "unsigned demo record; production denials are signed receipts"
      }));
      return log("step 02 — denial record inspected");
    } },
  { title: "Approve as the human",
    narration: "You are the natural person of record. Approving binds your name to the action in the receipt.",
    cta: "Approve as the human",
    run: function (out) {
      out.appendChild(recordBox({
        record: "approval",
        approver: "Sara Chen (demo human principal)",
        bound_to: "action db.delete_rows",
        note: "unsigned demo approval; production approvals are signed receipts"
      }));
      return log("step 03 — human approval recorded");
    } },
  { title: "Download the receipt bundle",
    narration: "The bundle holds the signed record, the hash chain, the declared obligations, and the evidence map.",
    cta: "Download bundle (.json)",
    run: function (out) {
      return loadFixture("valid_bundle.json").then(function (b) {
        downloadJson(b, "prove_it_demo_bundle.json");
        return log("step 04 — bundle downloaded (" + describeBundle(b) + ")");
      });
    } },
  { title: "Go offline",
    narration: "Arm simulated offline, or disconnect for real. Either way the page must prove it stopped calling the network.",
    cta: "Arm simulated offline",
    run: function (out) { return armOffline().then(function (msg) { return log("step 05 — " + msg); }); } },
  { title: "Verify in this browser",
    narration: "All checks run locally. Watch the request counter stay at zero while the verdict renders.",
    cta: "Verify offline now",
    run: function (out) {
      return loadFixture("valid_bundle.json").then(function (b) {
        var slot = el("div"); out.appendChild(slot);
        return runVerification(b, "valid_bundle", slot).then(function (r) {
          return log("step 06 — offline verification complete: " + r.verdict);
        });
      });
    } },
  { title: "Flip one byte",
    narration: "Change a single hex digit inside the record. The text still parses — integrity must catch it anyway.",
    cta: "Flip one byte and verify",
    run: function (out) {
      return loadFixture("valid_bundle.json").then(function (b) {
        var t = V.demoTamper(b);
        var slot = el("div"); out.appendChild(slot);
        return runVerification(t, "one-byte tampered (live flip)", slot).then(function (r) {
          return log("step 07 — tampered bundle verdict: " + r.verdict);
        });
      });
    } },
];

})();
