/*
 * vbind.js — emit-side transcript binding + canonical pre-bind images
 *
 * Prove It verifier module, EXEC-SPLIT2 re-split of vcore.js
 * (itself split from reference/verifier_monolith.js).
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Function bodies moved verbatim; only references that crossed a
 * module boundary now resolve through SZLV (phase-C pattern).
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

/* bindTranscript(bundle, [transcriptId]) — emit-side context binding.
 * Injects predicate.transcript_id + predicate.prev_digest into every
 * statement (inside the to-be-signed payload), re-encodes payloads, sets
 * the envelope-level prev_digest collateral links, recomputes the flat
 * chain_digests list, sets bundle.transcript_id, and CLEARS existing
 * signatures (payload bytes changed — a stale signature would be a lie).
 * Call BEFORE signing (demoSign does this for you). Mirrors receipt.py. */
function bindTranscript(bundle, transcriptId) {
  var envelopes = bundle && bundle.envelopes;
  if (!Array.isArray(envelopes) || envelopes.length === 0) {
    throw new Error("bundle.envelopes missing or empty");
  }
  // Pre-bind digests are over the CANONICAL statement image (shared with
  // receipt.py _canonical_sort), not the raw payload bytes, so a re-bind
  // through a different engine's serializer cannot desync the transcript id.
  var statements = envelopes.map(function (env) {
    var st0 = JSON.parse(SZLV.utf8Decode(SZLV.b64Decode(env.payload)));
    if (!st0 || typeof st0 !== "object") {
      throw new Error("cannot transcript-bind: statement not an object");
    }
    return st0;
  });
  var preDigests = statements.map(function (st0) {
    return SZLV.sha256Hex(prebindPayloadBytes(st0));
  });
  if (typeof transcriptId !== "string") transcriptId = SZLV.deriveTranscriptId(preDigests);
  var prev = SZLV.TRANSCRIPT_ANCHOR;
  for (var i = 0; i < envelopes.length; i++) {
    var env = envelopes[i];
    var st = statements[i];
    if (!st.predicate || typeof st.predicate !== "object") {
      throw new Error("cannot transcript-bind: statement/predicate not an object");
    }
    st.predicate.transcript_id = transcriptId;
    st.predicate.prev_digest = prev;
    var newRaw = SZLV.utf8Encode(JSON.stringify(st));
    env.payload = SZLV.b64EncodeBytes(newRaw);
    env.prev_digest = prev;
    env.signatures = [];
    prev = SZLV.sha256Hex(newRaw);
  }
  bundle.chain_digests = envelopes.map(function (env) {
    return SZLV.sha256Hex(SZLV.b64Decode(env.payload));
  });
  bundle.transcript_id = transcriptId;
  return transcriptId;
}

/* Canonical JSON image shared with receipt.py _canonical_sort: object keys
 * sorted recursively, array order preserved, compact separators, raw UTF-8
 * (JSON.stringify emits no ascii escaping) — byte-identical across engines. */
function canonicalJson(obj) {
  function walk(v) {
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      var out = "{", first = true;
      var keys = Object.keys(v).sort();
      for (var i = 0; i < keys.length; i++) {
        if (!first) out += ",";
        out += JSON.stringify(keys[i]) + ":" + walk(v[keys[i]]);
        first = false;
      }
      return out + "}";
    }
    if (Array.isArray(v)) {
      var arr = "[";
      for (var j = 0; j < v.length; j++) {
        if (j) arr += ",";
        arr += walk(v[j]);
      }
      return arr + "]";
    }
    return JSON.stringify(v);
  }
  return walk(obj);
}

/* Canonical image of a parsed statement WITHOUT its transcript-binding
 * keys, used to recompute the expected transcript id — a spliced envelope
 * can recycle transcript_id as cleartext but cannot make its own pre-bind
 * image match the transcript the id claims. */
function prebindPayloadBytes(statement) {
  var stOut = {};
  var keys = Object.keys(statement);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === "predicate" && statement.predicate &&
        typeof statement.predicate === "object" &&
        !Array.isArray(statement.predicate)) {
      var pOut = {};
      var pkeys = Object.keys(statement.predicate);
      for (var j = 0; j < pkeys.length; j++) {
        var pk = pkeys[j];
        if (pk !== "transcript_id" && pk !== "prev_digest") {
          pOut[pk] = statement.predicate[pk];
        }
      }
      stOut[k] = pOut;
    } else {
      stOut[k] = statement[k];
    }
  }
  return SZLV.utf8Encode(canonicalJson(stOut));
}

/* Expected tid for a bundle's current envelope set: digest each envelope's
 * pre-bind image and derive the context id exactly as bindTranscript did. */
function recomputeTranscriptId(envelopes) {
  var preDigests = envelopes.map(function (env) {
    return SZLV.sha256Hex(prebindPayloadBytes(env._statement));
  });
  return SZLV.deriveTranscriptId(preDigests);
}

SZLV.prebindPayloadBytes = prebindPayloadBytes;
SZLV.recomputeTranscriptId = recomputeTranscriptId;
SZLV.bindTranscript = bindTranscript;

})(typeof globalThis !== "undefined" ? globalThis : this);
