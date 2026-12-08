/*
 * vlegs-l4.js — hash-chain leg L4 (chain + transcript binding)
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

function runL4Chain(bundle, envelopes, ctx) {
var leg = ctx.leg, failStop = ctx.failStop;
var i;
  // L4 — hash chain + transcript binding (S2.6 remediation).
  // Gate: a bundle carrying signatures and/or a remote-sync acknowledgement
  // MUST be transcript-bound. Legacy exemption (S2.6 follow-up): the rule is
  // PROSPECTIVE, not retroactive — an unbound bundle whose envelopes are all
  // in the locked self-audit shape (schema GovernedAction/v1, action class
  // PAYLOAD_SYNTHESIS, the pre-transcript shipped surface) keeps its honest
  // verdict with the leg note below; every other signed/acked unbound bundle
  // is refused.
  var anySigned = envelopes.some(function (e) { return e.signatures.length > 0; });
  var acked = !!(bundle.sync && typeof bundle.sync === "object" &&
                 bundle.sync.remote_ack === true);
  var bundleTid = (typeof bundle.transcript_id === "string") ? bundle.transcript_id : null;
  var legacySelfAudit = envelopes.every(function (e) { return SZLV.isSelfAuditPredicate(e._statement && e._statement.predicate); });
  if (bundleTid === null) {
    if ((anySigned || acked) && !legacySelfAudit) {
      leg("L4", false, "MISMATCH",
          "bundle carries signatures and/or a sync acknowledgement but no transcript_id; " +
          "refusing an unbound bundle (legacy exemption covers pre-transcript-binding " +
          "self-audit bundles only)");
      ctx.out = failStop("MISMATCH"); return false;
    }
    if (legacySelfAudit) {
      leg("L4", true, "MISMATCH", "legacy self-audit bundle: pre-transcript-binding format");
    }
  }
  // Transcript-id recompute (S2.6 hardening of the binding gate): a bound
  // bundle's transcript_id must be derivable from the PRE-BIND digests of
  // exactly the envelopes present. Clone-and-MOVE attacks (S2.6 attack 4
  // splice/reorder against already-bound fixtures) cannot forge this: the
  // moved envelope's pre-bind image digests to a different context, so its
  // recycled transcript_id no longer commits to the host bundle.
  if (bundleTid !== null) {
    if (SZLV.recomputeTranscriptId(envelopes) !== bundleTid) {
      leg("L4", false, "MISMATCH",
          "transcript binding does not commit to these envelopes: " +
          "content re-serialized or envelopes moved across transcripts");
      ctx.out = failStop("MISMATCH"); return false;
    }
  }
  // Flat chain over the L0-cached bytes (single-read rule).
  var actual = envelopes.map(SZLV.envelopeContentDigest);
  var declared = bundle.chain_digests;
  if (Array.isArray(declared)) {
    if (actual.length !== declared.length) {
      var posLen = Math.min(actual.length, declared.length);
      leg("L4", false, "MISMATCH", "chain break at position " + posLen);
      ctx.out = failStop("MISMATCH"); return false;
    }
    var broke = -1;
    for (i = 0; i < actual.length; i++) {
      if (actual[i] !== declared[i]) { broke = i; break; }
    }
    if (broke !== -1) {
      leg("L4", false, "MISMATCH", "chain break at position " + broke);
      ctx.out = failStop("MISMATCH"); return false;
    }
  }
  // Transcript links: a bound envelope carries BOTH the unsigned collateral
  // prev_digest and the signer-attested predicate prev_digest; both must
  // match the chain. Legacy envelopes (no binding fields at all) keep the
  // flat-list semantics, and the leg says exactly what that cannot detect.
  var prev = SZLV.TRANSCRIPT_ANCHOR;
  // The legacy self-audit note above already disclosed the pre-binding
  // format for exempt bundles; don't add the generic flat-list warning.
  var warned = (bundleTid === null && legacySelfAudit);
  for (i = 0; i < envelopes.length; i++) {
    var env = envelopes[i];
    var pred = env._statement && typeof env._statement === "object"
      ? env._statement.predicate : null;
    var ptid = SZLV.predicateTranscriptId(pred);
    var hasPrev = Object.prototype.hasOwnProperty.call(env, "prev_digest");
    if (ptid !== null) {
      if (!hasPrev || env.prev_digest !== prev) {
        leg("L4", false, "MISMATCH", "prev_digest link break at position " + i);
        ctx.out = failStop("MISMATCH"); return false;
      }
      if (!pred || typeof pred !== "object" || pred.prev_digest !== prev) {
        leg("L4", false, "MISMATCH",
            "item " + i + " signed predicate prev_digest does not match the transcript link");
        ctx.out = failStop("MISMATCH"); return false;
      }
    } else if (hasPrev) {
      if (env.prev_digest !== prev) {
        leg("L4", false, "MISMATCH", "prev_digest link break at position " + i);
        ctx.out = failStop("MISMATCH"); return false;
      }
    } else if (!warned) {
      leg("L4", true, "MISMATCH",
          "legacy flat digest list: envelopes carry no prev_digest links; " +
          "splice/reorder of a foreign envelope not detectable without transcript binding");
      warned = true;
    }
    prev = actual[i];
  }
  // Statement<->bundle consistency: for statements embedding an attested
  // thread digest, the bundle-level evidence artifact for the same
  // obligation must equal it. A self-consistent forged chain over a
  // tampered statement (S2.6 attack 1) disagrees with the bundle's own
  // evidence map here — detectable even in hash-only mode.
  var evThread = (bundle.evidence && typeof bundle.evidence === "object" &&
                  typeof bundle.evidence.thread_digest === "string")
    ? bundle.evidence.thread_digest : null;
  if (evThread !== null) {
    for (i = 0; i < envelopes.length; i++) {
      var predB = envelopes[i]._statement && typeof envelopes[i]._statement === "object"
        ? envelopes[i]._statement.predicate : null;
      var pev = (predB && typeof predB === "object") ? predB.evidence : null;
      var attested = (pev && typeof pev === "object" &&
                      typeof pev.thread_digest_sha256 === "string")
        ? pev.thread_digest_sha256 : null;
      if (attested !== null && attested !== evThread) {
        leg("L4", false, "MISMATCH",
            "item " + i + " bundle evidence thread_digest does not match the statement-attested digest");
        ctx.out = failStop("MISMATCH"); return false;
      }
    }
  }
  leg("L4", true, "MISMATCH", "chain ok");
return true;
}

SZLV.runL4Chain = runL4Chain;

})(typeof globalThis !== "undefined" ? globalThis : this);
