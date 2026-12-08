/*
 * vlesig.js — fail-closed per-record legs L1 signatures, L2 statement layer, L3 action-record rules
 *
 * Prove It verifier module, split from reference/verifier_monolith.js.
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Leg bodies are verbatim ports; semantics are unchanged.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

var STATEMENT_TYPE = SZLV.STATEMENT_TYPE;
var PREDICATE_TYPE = SZLV.PREDICATE_TYPE;

async function runL1Signatures(envelopes, ctx) {
var leg = ctx.leg, failStop = ctx.failStop, soft = ctx.soft;
var i;
  // L1 — signatures. Empty across all items => soft UNSIGNED-LOCAL.
  // (S2.6 remediation) Every call reports WHICH signature engine checked
  // (or refused) the signatures, so a fallback engine is never silently
  // confused with the native primitive.
  var engineInfo = ctx.opts.engineInfo || {};
  if (engineInfo.fallback === true) {
    leg("L1", true, null,
        "signature engine: integrity-pinned @noble/ed25519 fallback (sha256 3cd57db4\u2026) " +
        "in use for this verification");
  }
  var anySigned = envelopes.some(function (e) { return e.signatures.length > 0; });
  if (!anySigned) {
    leg("L1", false, "UNSIGNED-LOCAL",
        "no signatures present (key management not landed); hash-only integrity mode");
    soft.push("UNSIGNED-LOCAL");
  } else {
    var trust = ctx.opts.trustedKey || null;
    var pubHex = trust && typeof trust.public_key_hex === "string"
      ? trust.public_key_hex : null;
    if (!pubHex || !SZLV.isHex64(pubHex)) {
      leg("L1", false, "UNSIGNED-LOCAL",
          "signatures present but no trust anchor supplied; hash-only mode " +
          "(bundle-supplied keys are never trusted)");
      soft.push("UNSIGNED-LOCAL");
    } else {
      var pubBytes = SZLV.hexDecode(pubHex);
      var sigFailed = false;
      for (i = 0; i < envelopes.length && !sigFailed; i++) {
        var ent = envelopes[i];
        if (ent.signatures.length === 0) {
          leg("L1", false, "MISMATCH", "item " + i + " carries no signature while others do");
          sigFailed = true;
          break;
        }
        for (var s = 0; s < ent.signatures.length; s++) {
          var sig = ent.signatures[s];
          if (!sig || typeof sig.sig !== "string" || !/^[0-9a-f]{128}$/.test(sig.sig)) {
            leg("L1", false, "MISMATCH", "item " + i + " carries a malformed signature entry");
            sigFailed = true;
            break;
          }
          // PAE over the L0-cached decoded bytes ONLY (single-read rule).
          var pae = SZLV.buildPreimage(ent.payloadType, ent._decodedPayload);
          var okSig = await SZLV.ed25519Verify(
            SZLV.hexDecode(sig.sig), pae, pubBytes, ctx.opts.engineInfo);
          if (!okSig) {
            leg("L1", false, "MISMATCH",
                "signature check failed on item " + i + " against pinned key " + pubHex.slice(0, 16) + "\u2026");
            sigFailed = true;
            break;
          }
        }
      }
      if (sigFailed) { ctx.out = failStop("MISMATCH"); return false; }
      leg("L1", true, "UNSIGNED-LOCAL", "signatures verified offline against the pinned key");
    }
  }
return true;
}

function runL2Statements(envelopes, ctx) {
var leg = ctx.leg, failStop = ctx.failStop;
var i;
  // L2 — statement layer (defensive: a parseable non-object statement is
  // MISMATCH, never a crash; JSON strings/null/arrays land here)
  for (i = 0; i < envelopes.length; i++) {
    var st = envelopes[i]._statement;
    if (!st || typeof st !== "object" || Array.isArray(st)) {
      leg("L2", false, "MISMATCH", "item " + i + " statement missing or not an object");
      ctx.out = failStop("MISMATCH"); return false;
    }
    if (st._type !== STATEMENT_TYPE || st.predicateType !== PREDICATE_TYPE) {
      leg("L2", false, "MISMATCH", "item " + i + " declares an unexpected statement or action type");
      ctx.out = failStop("MISMATCH"); return false;
    }
  }
  leg("L2", true, "MISMATCH", "statement layer ok");
return true;
}

function runL3ActionRules(envelopes, ctx) {
var leg = ctx.leg, failStop = ctx.failStop;
var i;
  // L3 — action-record rules + symmetric transcript binding
  // (S2.6 remediation):
  //  * bundle declares a transcript id  -> every predicate MUST bind to
  //    exactly it (a foreign signed statement spliced into this wrapper is
  //    MISMATCH even with a valid pinned-key signature)
  //  * a predicate is transcript-bound but the bundle declares no id ->
  //    MISMATCH (deleting bundle.transcript_id must not weaken the binding)
  var bundleTid = (ctx.bundle && typeof ctx.bundle.transcript_id === "string")
    ? ctx.bundle.transcript_id : null;
  for (i = 0; i < envelopes.length; i++) {
    if (!envelopes[i]._statement || typeof envelopes[i]._statement !== "object" ||
        Array.isArray(envelopes[i]._statement)) {
      leg("L3", false, "MISMATCH", "item " + i + " statement missing or not an object");
      ctx.out = failStop("MISMATCH"); return false;
    }
    var pred = envelopes[i]._statement.predicate;
    if (!pred || typeof pred !== "object" || Array.isArray(pred)) {
      leg("L3", false, "MISMATCH", "item " + i + " action record missing or not an object");
      ctx.out = failStop("MISMATCH"); return false;
    }
    if (pred.schema !== "GovernedAction/v1") {
      leg("L3", false, "MISMATCH", "item " + i + " action-record schema unexpected");
      ctx.out = failStop("MISMATCH"); return false;
    }
    var human = pred.human_principal || {};
    if (human.is_service_account !== false) {
      leg("L3", false, "MISMATCH",
          "item " + i + ": the human-approver field must be a natural person constant");
      ctx.out = failStop("MISMATCH"); return false;
    }
    var ptid = SZLV.predicateTranscriptId(pred);
    if (bundleTid !== null) {
      if (ptid !== bundleTid) {
        leg("L3", false, "MISMATCH",
            "item " + i + " action record is not bound to the bundle transcript");
        ctx.out = failStop("MISMATCH"); return false;
      }
    } else if (ptid !== null) {
      leg("L3", false, "MISMATCH",
          "item " + i + " action record declares transcript binding but the bundle carries no transcript_id");
      ctx.out = failStop("MISMATCH"); return false;
    }
  }
  leg("L3", true, "MISMATCH", "action-record rules ok");
return true;
}

SZLV.runL1Signatures = runL1Signatures;
SZLV.runL2Statements = runL2Statements;
SZLV.runL3ActionRules = runL3ActionRules;

})(typeof globalThis !== "undefined" ? globalThis : this);
