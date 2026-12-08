/*
 * vlegs-l5.js — evidence leg L5 (locked policy obligations)
 *
 * Prove It verifier module, EXEC-SPLIT2 re-split of vlegs.js
 * (itself split from reference/verifier_monolith.js).
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Function bodies moved verbatim; only references that crossed a
 * module boundary now resolve through SZLV (phase-C pattern).
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

function runL5Evidence(bundle, envelopes, ctx) {
var leg = ctx.leg, failStop = ctx.failStop;
var i;
  // L5 — evidence obligations (S2.6 remediation). The obligation set comes
  // from the LOCKED POLICY TABLE keyed by the statement's schema + action
  // class; the bundle-declared list can only be used for action classes
  // the policy does not cover, and then the leg says so. Deleting an
  // obligation from the bundle can never shrink the gate again.
  // Missing evidence => INCOMPLETE, never PASS — even when every crypto
  // leg passed. L5 executes BEFORE L4: the completeness gate is
  // statement-derived policy and must report INCOMPLETE even on bundles
  // whose chain/binding would also fail.
  var evidence = (bundle.evidence && typeof bundle.evidence === "object" &&
                  !Array.isArray(bundle.evidence)) ? bundle.evidence : {};
  var lockedExpected = null;
  var sawUnknownClass = false;
  for (i = 0; i < envelopes.length; i++) {
    var st = envelopes[i]._statement;
    var pred = (st && typeof st === "object") ? st.predicate : null;
    var schema = (pred && typeof pred === "object") ? pred.schema : undefined;
    var aclass = (pred && typeof pred === "object" && pred.action &&
                  typeof pred.action === "object") ? pred.action.class : undefined;
    var locked = SZLV.LOCKED_OBLIGATION_SETS[schema + "|" + aclass];
    if (!locked) {
      sawUnknownClass = true;
    } else if (lockedExpected === null) {
      lockedExpected = locked.slice();
    } else if (JSON.stringify(locked) !== JSON.stringify(lockedExpected)) {
      leg("L5", false, "INCOMPLETE", "mixed locked obligation policies across envelopes");
      ctx.out = failStop("INCOMPLETE"); return false;
    }
  }
  var declared = Array.isArray(bundle.obligations)
    ? bundle.obligations.filter(function (o) { return typeof o === "string"; }) : [];
  var required, policyNote;
  if (lockedExpected !== null) {
    required = lockedExpected.slice();
    for (i = 0; i < declared.length; i++) {
      if (required.indexOf(declared[i]) === -1) required.push(declared[i]);
    }
    policyNote = "locked policy";
  } else {
    required = declared;
    policyNote = null;
  }
  var missing = required.filter(function (o) { return !evidence[o]; });
  if (missing.length) {
    leg("L5", false, "INCOMPLETE",
        "missing evidence obligations: " + missing.join(", ") +
        " (" + (policyNote || "bundle-declared policy") +
        (sawUnknownClass && lockedExpected !== null ? "; unknown action class(es) present" : "") + ")");
    ctx.out = failStop("INCOMPLETE"); return false;
  }
  var notes = [];
  if (lockedExpected !== null) notes.push("locked policy set enforced");
  if (sawUnknownClass) {
    notes.push("unknown action class(es): bundle-declared obligation set used" +
      (lockedExpected !== null ? " in addition to the locked set" : ""));
  }
  leg("L5", true, "INCOMPLETE",
      "obligations satisfied" + (notes.length ? " (" + notes.join("; ") + ")" : ""));
return true;
}

SZLV.runL5Evidence = runL5Evidence;

})(typeof globalThis !== "undefined" ? globalThis : this);
