/* Article 12 logging conformance profile — report export from a verified bundle.
 *
 * Builds a per-field conformance report (JSON, downloadable). Every field is
 * PASS, INCOMPLETE, or UNKNOWN — a field never silently passes. The report
 * carries the bundle verdict and the honesty footer verbatim. It never
 * claims compliance: applicability, classification, and deployer obligations
 * are customer-specific; the retention floor is six months.
 *
 * Global: window.Article12 (also module.exports for tooling checks).
 *
 * article12-core.js — profile constants and decode helpers, split from
 * reference/article12_monolith.js (which exceeded the per-file size cap).
 * Registers root.Article12Core; bodies are verbatim.
 */
"use strict";

(function (root) {

  var RETENTION_FLOOR = "6 months";
  var PROFILE_NAME = "Article 12 logging conformance profile";
  var APPLICABILITY_NOTE =
    "Applicability, classification, and deployer obligations are customer-specific. " +
    "This report is a conformance profile over one receipt bundle, not a certification.";
  var HONESTY_FOOTER = "A signature proves integrity and signer identity, not factual truth.";
  var SIDE_EFFECT_CLASSES = ["NONE", "REVERSIBLE", "COMPENSATABLE", "IRREVERSIBLE"];

  function b64DecodeText(b64) {
    if (typeof atob !== "undefined") {
      var bin = atob(String(b64));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(String(b64), "base64").toString("utf8");
  }

  function firstStatement(bundle) {
    try {
      if (!bundle || !Array.isArray(bundle.envelopes) || !bundle.envelopes.length) return null;
      return JSON.parse(b64DecodeText(bundle.envelopes[0].payload));
    } catch (e) {
      return null;
    }
  }

  function row(field, status, detail) {
    return { field: field, status: status, detail: detail };
  }

root.Article12Core = {
  RETENTION_FLOOR: RETENTION_FLOOR,
  PROFILE_NAME: PROFILE_NAME,
  APPLICABILITY_NOTE: APPLICABILITY_NOTE,
  HONESTY_FOOTER: HONESTY_FOOTER,
  SIDE_EFFECT_CLASSES: SIDE_EFFECT_CLASSES,
  b64DecodeText: b64DecodeText,
  firstStatement: firstStatement,
  row: row
};
})(typeof globalThis !== "undefined" ? globalThis : this);

if (typeof module !== "undefined" && module.exports) {
  module.exports = (typeof globalThis !== "undefined" ? globalThis : this).Article12Core;
}
