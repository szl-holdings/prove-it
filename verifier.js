/*
 * verifier.js — thin aggregator: exposes the assembled SZLV namespace as
 * window.SZLVerifier (browser) and module.exports (Node tooling).
 * Loaded last, after vcore.js / vsig.js / vlegs.js / vlesig.js / vstate.js.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV;
if (!SZLV || typeof SZLV.verifyBundle !== "function") {
  throw new Error("Prove It modules missing: load vcore.js, vsig.js, vlegs.js, vlesig.js, vstate.js first");
}
root.SZLVerifier = SZLV;
if (typeof module !== "undefined" && module.exports) {
  module.exports = SZLV;
}
})(typeof globalThis !== "undefined" ? globalThis : this);
