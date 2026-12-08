/*
 * vlegs.js — verification ctx + structural leg L0
 * (EXEC-SPLIT2: L5 -> vlegs-l5.js, L4 -> vlegs-l4.js)
 *
 * Prove It verifier module, split from reference/verifier_monolith.js.
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Leg bodies are verbatim ports; semantics are unchanged.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

var PAYLOAD_TYPE = SZLV.PAYLOAD_TYPE;

/* --- Bundle primitive checks --- */
function isHex64(s) {
  return typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
}

function envelopeContentDigest(env) {
  // S2.6 remediation (TOCTOU): when called by verifyBundle, L0 has already
  // single-read env.payload into env._payload and cached its decoded bytes
  // in env._decodedPayload — digest ONLY the cache, never re-read. It is
  // now INFORMATIONALLY IMPOSSIBLE for a getter-backed hostile envelope to
  // desync the bytes L1 sign-checks from the bytes this digest commits to.
  if (env._decodedPayload) return SZLV.sha256Hex(env._decodedPayload);
  // Library path (direct call on a fresh envelope): historical single read.
  return SZLV.sha256Hex(SZLV.b64Decode(env.payload)); // digest over DECODED payload bytes
}

function makeCtx(opts) {
  opts = opts || {};
  var legs = [];
  var soft = [];
  var leg = function (name, ok, verdictIfFail, detail) {
    var entry = { leg: name, ok: !!ok, verdict_if_fail: verdictIfFail, detail: detail };
    legs.push(entry);
    return entry;
  };
  var result = function (verdict) {
    return {
      verdict: verdict,
      legs: legs,
      verdicts_taxonomy: SZLV.VERDICTS.slice(),
      engine: opts.engineLabel || "hash-only",
      honesty_footer: "A signature proves integrity and signer identity, not factual truth."
    };
  };
  var failStop = function (verdict) { return result(verdict); };
  return { legs: legs, soft: soft, leg: leg, result: result,
           failStop: failStop, opts: opts, envelopes: null, out: null };
}

async function runL0Structure(bundle, ctx) {
var leg = ctx.leg, failStop = ctx.failStop;
  ctx.bundle = bundle;  // L3 transcript-binding rule reads bundle.transcript_id
  if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) {
    leg("L0", false, "UNAVAILABLE", "input is not a bundle object");
    ctx.out = failStop("UNAVAILABLE"); return false;
  }
  var envelopes = bundle.envelopes;
  if (!Array.isArray(envelopes) || envelopes.length === 0) {
    leg("L0", false, "UNAVAILABLE", "bundle.envelopes missing or empty");
    ctx.out = failStop("UNAVAILABLE"); return false;
  }
  // L0 — structural
  for (var i = 0; i < envelopes.length; i++) {
    var env = envelopes[i];
    if (!env || typeof env !== "object" || Array.isArray(env)) {
      leg("L0", false, "UNAVAILABLE", "item " + i + " in the receipt chain is not an object");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    // The transcript-binding collateral link is part of the extended shape.
    var pubKeys = Object.keys(env).filter(function (k) { return k.charAt(0) !== "_"; });
    pubKeys.sort();
    var want = ["payload", "payloadType", "prev_digest", "signatures"];
    var wantLegacy = ["payload", "payloadType", "signatures"];
    var pubJSON = JSON.stringify(pubKeys);
    if (pubJSON !== JSON.stringify(wantLegacy) && pubJSON !== JSON.stringify(want)) {
      leg("L0", false, "UNAVAILABLE", "item " + i + " does not have the required signed-record shape");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    if (env.payloadType !== PAYLOAD_TYPE) {
      leg("L0", false, "UNAVAILABLE", "item " + i + " declares an unknown content type");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    if (!Array.isArray(env.signatures)) {
      leg("L0", false, "UNAVAILABLE", "item " + i + " signature list is malformed");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    // SINGLE-READ RULE: env.payload is read exactly once, here. The raw
    // string (_payload) and the decoded bytes (_decodedPayload) are cached;
    // every later leg digests/signs-checks ONLY the cache.
    var payloadOnce = env.payload;
    var raw, statement;
    try {
      raw = SZLV.b64Decode(payloadOnce);
    } catch (e) {
      leg("L0", false, "UNAVAILABLE",
          "item " + i + " content is undecodable: malformed is not forged");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    try {
      statement = JSON.parse(SZLV.utf8Decode(raw));
    } catch (parseErr) {
      leg("L0", false, "UNAVAILABLE",
          "item " + i + " content is undecodable: malformed is not forged");
      ctx.out = failStop("UNAVAILABLE"); return false;
    }
    env._statement = statement;
    env._payload = payloadOnce;
    env._decodedPayload = raw;  // L4/L1 digest ONLY this
  }
  leg("L0", true, "UNAVAILABLE", "structure ok");
ctx.envelopes = envelopes;
return true;
}

SZLV.isHex64 = isHex64;
SZLV.envelopeContentDigest = envelopeContentDigest;
SZLV.makeCtx = makeCtx;
SZLV.runL0Structure = runL0Structure;

})(typeof globalThis !== "undefined" ? globalThis : this);
