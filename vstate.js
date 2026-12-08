/*
 * vstate.js — sync leg L6, verdict precedence UNSIGNED-LOCAL > PENDING_SYNC > VERIFIED, report leg L7, orchestrator, demo tamper
 *
 * Prove It verifier module, split from reference/verifier_monolith.js.
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Leg bodies are verbatim ports; semantics are unchanged.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

function finishVerdict(bundle, ctx) {
var leg = ctx.leg, soft = ctx.soft;
  // L6 — sync state (soft)
  var ack = bundle.sync && bundle.sync.remote_ack;
  if (ack !== true) {
    leg("L6", false, "PENDING_SYNC", "remote durability not acknowledged");
    soft.push("PENDING_SYNC");
  } else {
    leg("L6", true, "PENDING_SYNC", "synced");
  }

  var softVerdict = null;
  if (soft.indexOf("UNSIGNED-LOCAL") !== -1) softVerdict = "UNSIGNED-LOCAL";
  else if (soft.indexOf("PENDING_SYNC") !== -1) softVerdict = "PENDING_SYNC";
  else softVerdict = "VERIFIED";

  // L7 — verification report. Reachable only after L0 structure passed.
  // The report is always honest about the verdict it carries; it never
  // upgrades an honest state and never silently passes a field.
  leg("L7", true, null,
      "verification report ready: Article 12 logging conformance profile, verdict " + softVerdict + " included");
return ctx.result(softVerdict);
}

async function verifyBundle(bundle, opts) {
  if (typeof SZLV.runL0Structure !== "function") {
    throw new Error("SZLV module order: vcore -> vsig -> vlegs -> vlesig -> vstate");
  }
  var ctx = SZLV.makeCtx(opts);
  if (!(await SZLV.runL0Structure(bundle, ctx))) return ctx.out;
  if (!(await SZLV.runL1Signatures(ctx.envelopes, ctx))) return ctx.out;
  if (!SZLV.runL2Statements(ctx.envelopes, ctx)) return ctx.out;
  if (!SZLV.runL3ActionRules(ctx.envelopes, ctx)) return ctx.out;
  // S2.6 remediation: L5 (locked policy completeness) executes BEFORE L4
  // (chain + transcript binding), mirroring receipt.py: a bundle failing
  // both reports the completeness failure first.
  if (!SZLV.runL5Evidence(bundle, ctx.envelopes, ctx)) return ctx.out;
  if (!SZLV.runL4Chain(bundle, ctx.envelopes, ctx)) return ctx.out;
  return finishVerdict(bundle, ctx);
}

/* Demo tamper: flip one hex digit inside the decoded payload, re-encode.
 * Mirrors the reference verifier's --tamper path: JSON stays valid, so
 * L0-L3 pass and L4 names the break. Works offline via the pure-JS
 * base64/SHA-256 above. */
function demoTamper(bundle) {
  var copy = JSON.parse(JSON.stringify(bundle));
  var env = copy.envelopes[0];
  var raw = SZLV.utf8Decode(SZLV.b64Decode(env.payload));
  var needle = '"thread_digest_sha256":"';
  var at = raw.indexOf(needle);
  if (at === -1) return null;
  var pos = at + needle.length + 3;
  var ch = raw[pos];
  var flipped = (ch === "1") ? "0" : "1";
  copy.envelopes[0].payload = b64EncodeUtf8(raw.slice(0, pos) + flipped + raw.slice(pos + 1));
  return copy;
}

function b64EncodeUtf8(str) {
  var bytes = SZLV.utf8Encode(str);
  if (typeof btoa !== "undefined") {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  return Buffer.from(bytes).toString("base64");
}

SZLV.finishVerdict = finishVerdict;
SZLV.verifyBundle = verifyBundle;
SZLV.demoTamper = demoTamper;
SZLV.b64EncodeUtf8 = b64EncodeUtf8;

})(typeof globalThis !== "undefined" ? globalThis : this);
