/*
 * vpre.js — DSSE PAE preimage, locked policy table, transcript-id helpers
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

/* Signature preimage: "DSSEv1" SP LEN(type) SP type SP LEN(body) SP body,
 * with LEN over the DECODED body bytes — never the base64 length.
 * The head literal MUST match the reference tooling (verify_bundle.py
 * pae_preimage, gen_fixtures.py) byte-for-byte, or Python-signed bundles
 * will fail verification here (cross-domain split). */
function buildPreimage(payloadType, decodedBody) {
  var pt = SZLV.utf8Encode(payloadType);
  var ptLen = SZLV.utf8Encode(String(pt.length));
  var bodyLen = SZLV.utf8Encode(String(decodedBody.length));
  var head = SZLV.utf8Encode("DSSEv1 ");
  var pae = new Uint8Array(head.length + ptLen.length + 1 + pt.length + 1 +
                           bodyLen.length + 1 + decodedBody.length);
  var o = 0;
  function put(arr) { pae.set(arr, o); o += arr.length; }
  put(head); put(ptLen); o++; pae[o - 1] = 0x20;
  put(pt); o++; pae[o - 1] = 0x20;
  put(bodyLen); o++; pae[o - 1] = 0x20;
  pae.set(decodedBody, o);
  return pae;
}

/* --- S2.6 remediation: locked policy + transcript binding constants --- */

/* Locked evidence obligations, keyed by "<predicate schema>|<action class>".
 * Enforced from THIS table at L5; the bundle-declared obligations list can
 * never shrink the gate for a covered action class (deletion attacks).
 * Mirrors receipt.py LOCKED_OBLIGATION_SETS. */
var LOCKED_OBLIGATION_SETS = {
  "GovernedAction/v1|PAYLOAD_SYNTHESIS":
    ["thread_digest", "report_digests", "gate_exit_codes"]
};

/* Transcript binding. Envelope 0's prev_digest anchor = sha256(""), the
 * same constant receipt.py exposes as TRANSCRIPT_ANCHOR. */
var TRANSCRIPT_ANCHOR =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

/* The transcript id an envelope's predicate binds to, if any. Canonical
 * field only — a cleartext mirror elsewhere could be copied into a hostile
 * wrapper, so only the signer-attested predicate field counts. */
function predicateTranscriptId(pred) {
  if (!pred || typeof pred !== "object") return null;
  return (typeof pred.transcript_id === "string") ? pred.transcript_id : null;
}

/* Locked self-audit shape (the pre-transcript-binding shipped surface):
 * GovernedAction/v1 schema with action class PAYLOAD_SYNTHESIS. Governs
 * the L4 legacy exemption: only bundles in this exact shape keep honest
 * verdicts without a transcript binding. Mirrors receipt.py. */
function isSelfAuditPredicate(pred) {
  if (!pred || typeof pred !== "object" || Array.isArray(pred)) return false;
  var action = pred.action;
  return pred.schema === "GovernedAction/v1" &&
         action && typeof action === "object" && !Array.isArray(action) &&
         action.class === "PAYLOAD_SYNTHESIS";
}

/* Deterministic transcript id over the pre-bind content digests
 * (opaque context name; the signed per-envelope prev_digest links carry
 * the ordering). Byte-identical rule to receipt.py bind_transcript. */
function deriveTranscriptId(contentDigests) {
  return SZLV.sha256Hex(SZLV.utf8Encode("szl-transcript/v1 " + contentDigests.join(" ")));
}

SZLV.buildPreimage = buildPreimage;
SZLV.LOCKED_OBLIGATION_SETS = LOCKED_OBLIGATION_SETS;
SZLV.TRANSCRIPT_ANCHOR = TRANSCRIPT_ANCHOR;
SZLV.predicateTranscriptId = predicateTranscriptId;
SZLV.isSelfAuditPredicate = isSelfAuditPredicate;
SZLV.deriveTranscriptId = deriveTranscriptId;

})(typeof globalThis !== "undefined" ? globalThis : this);
