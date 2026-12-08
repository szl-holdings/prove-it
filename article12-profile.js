/* Article 12 logging conformance profile — per-field report builder.
 * buildReport is verbatim from reference/article12_monolith.js; every helper
 * name it uses is a local alias of root.Article12Core (article12-core.js
 * loads first). Registers root.Article12Profile.
 */
"use strict";

(function (root) {
var C = root.Article12Core;
if (!C) {
  throw new Error("Prove It modules missing: load article12-core.js first");
}
var RETENTION_FLOOR = C.RETENTION_FLOOR;
var PROFILE_NAME = C.PROFILE_NAME;
var APPLICABILITY_NOTE = C.APPLICABILITY_NOTE;
var HONESTY_FOOTER = C.HONESTY_FOOTER;
var SIDE_EFFECT_CLASSES = C.SIDE_EFFECT_CLASSES;
var firstStatement = C.firstStatement;
var row = C.row;

  /* Map each receipt field to its profile row. Missing data renders
   * INCOMPLETE; fields this offline bundle cannot assert render UNKNOWN. */
  function buildReport(bundle, verdictResult, meta) {
    meta = meta || {};
    var st = firstStatement(bundle);
    var pred = (st && st.predicate) || {};
    var rows = [];
    var verdict = verdictResult && verdictResult.verdict || "UNAVAILABLE";

    var recordCount = (bundle && Array.isArray(bundle.envelopes)) ? bundle.envelopes.length : 0;
    rows.push(row("records.count",
      recordCount > 0 ? "PASS" : "INCOMPLETE",
      recordCount > 0 ? recordCount + " receipt record(s) in bundle" : "no receipt records found"));

    var actor = pred.actor || {};
    rows.push(row("actor.id",
      actor.id ? "PASS" : "INCOMPLETE",
      actor.id ? "acting agent recorded as " + actor.id : "acting agent not recorded"));
    rows.push(row("actor.is_service_account",
      typeof actor.is_service_account === "boolean" ? "PASS" : "INCOMPLETE",
      typeof actor.is_service_account === "boolean"
        ? "agent actor flagged is_service_account=" + actor.is_service_account
        : "agent actor flag missing"));

    var human = pred.human_principal || {};
    var humanOk = human.is_service_account === false;
    var humanNamed = humanOk && human.id;
    rows.push(row("human_principal",
      humanNamed ? "PASS" : "INCOMPLETE",
      humanNamed
        ? "natural person on record: " + human.id
        : "no natural person on record for this run; a run cannot attest its own operator"));

    var action = pred.action || {};
    rows.push(row("action.class",
      action["class"] ? "PASS" : "INCOMPLETE",
      action["class"] ? "action class " + action["class"] : "action class missing"));
    var sec = action.side_effect_class;
    var secKnown = SIDE_EFFECT_CLASSES.indexOf(sec) !== -1;
    rows.push(row("action.side_effect_class",
      secKnown ? "PASS" : (sec ? "INCOMPLETE" : "INCOMPLETE"),
      secKnown
        ? "side-effect class " + sec + " (one of four locked classes)"
        : "side-effect class " + (sec || "missing") + " is outside the four locked classes"));

    var authority = pred.authority || {};
    rows.push(row("authority.policy_revision",
      authority.policy_revision ? "PASS" : "UNKNOWN",
      authority.policy_revision
        ? "policy revision " + authority.policy_revision
        : "no policy authority evaluation recorded in this bundle"));

    var evidence = pred.evidence || {};
    var completeness = evidence.completeness;
    rows.push(row("evidence.completeness",
      completeness === "COMPLETE" ? "PASS" : "INCOMPLETE",
      completeness === "COMPLETE"
        ? "declared evidence obligations satisfied"
        : "evidence obligations unmet" +
          (Array.isArray(evidence.missing_obligations) && evidence.missing_obligations.length
            ? ": " + evidence.missing_obligations.join(", ")
            : "")));

    var anchoring = pred.anchoring || {};
    rows.push(row("anchoring.transparency_log",
      anchoring.rekor_v2_entry ? "PASS" : "UNKNOWN",
      anchoring.rekor_v2_entry ? "transparency-log entry present"
        : "no transparency anchor: this run is offline by design"));
    rows.push(row("anchoring.trusted_timestamp",
      anchoring.rfc3161_token ? "PASS" : "UNKNOWN",
      anchoring.rfc3161_token ? "trusted timestamp token present"
        : "no trusted timestamp: requires a live time-stamp authority"));

    var sync = pred.synchronization || {};
    var acked = bundle && bundle.sync && bundle.sync.remote_ack === true;
    rows.push(row("synchronization.remote_ack",
      acked ? "PASS" : "INCOMPLETE",
      acked ? "remote durability acknowledged"
        : "remote durability not acknowledged (local-only durability; " +
          (sync.local_durability || "no local durability note") + ")"));

    var limitations = Array.isArray(pred.limitations) ? pred.limitations : [];
    rows.push(row("limitations.declared",
      limitations.length ? "PASS" : "INCOMPLETE",
      limitations.length
        ? limitations.length + " limitation(s) declared by the emitter"
        : "no limitations declared"));

    rows.push(row("verdict.carried",
      "PASS",
      "bundle verdict at export time: " + verdict +
      " (the report never upgrades an honest state)"));

    var incomplete = rows.filter(function (r) { return r.status === "INCOMPLETE"; }).length;
    var unknown = rows.filter(function (r) { return r.status === "UNKNOWN"; }).length;

    return {
      profile: PROFILE_NAME,
      generated_at: new Date().toISOString(),
      generator: "prove-it static verifier (in-browser, offline-capable)",
      applicability: APPLICABILITY_NOTE,
      retention_floor: RETENTION_FLOOR,
      bundle_verdict: verdict,
      bundle_label: bundle && bundle.demo_label || meta.label || null,
      rows: rows,
      summary: {
        fields: rows.length,
        pass: rows.length - incomplete - unknown,
        incomplete: incomplete,
        unknown: unknown
      },
      limitations: limitations,
      honesty_footer: HONESTY_FOOTER
    };
  }

root.Article12Profile = {
  PROFILE_NAME: PROFILE_NAME,
  RETENTION_FLOOR: RETENTION_FLOOR,
  HONESTY_FOOTER: HONESTY_FOOTER,
  buildReport: buildReport
};
})(typeof globalThis !== "undefined" ? globalThis : this);

if (typeof module !== "undefined" && module.exports) {
  module.exports = (typeof globalThis !== "undefined" ? globalThis : this).Article12Profile;
}
