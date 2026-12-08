/* Article 12 logging conformance profile — public facade.
 * Keeps the original window.Article12 surface exactly (buildReport from
 * article12-profile.js, download defined here, verbatim from
 * reference/article12_monolith.js). Loads after article12-core.js and
 * article12-profile.js.
 */
"use strict";

(function (root) {
  function download(report, filename) {
    var blob = new Blob([JSON.stringify(report, null, 2) + "\n"],
      { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename || "article12_conformance_report.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
    return a.download;
  }

var P = root.Article12Profile;
if (!P || typeof P.buildReport !== "function") {
  throw new Error("Prove It modules missing: load article12-core.js and article12-profile.js first");
}
root.Article12 = {
  PROFILE_NAME: P.PROFILE_NAME,
  RETENTION_FLOOR: P.RETENTION_FLOOR,
  HONESTY_FOOTER: P.HONESTY_FOOTER,
  buildReport: P.buildReport,
  download: download
};
})(typeof globalThis !== "undefined" ? globalThis : this);

if (typeof module !== "undefined" && module.exports) {
  module.exports = (typeof globalThis !== "undefined" ? globalThis : this).Article12;
}
