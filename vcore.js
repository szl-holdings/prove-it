/*
 * vcore.js — constants, encoders, pure-JS SHA-256
 *
 * Prove It verifier module, split from reference/verifier_monolith.js.
 * EXEC-SPLIT2: PAE preimage + transcript binding moved to vpre.js /
 * vbind.js; this file keeps the constants/encoders/SHA-256 cluster.
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Leg bodies are verbatim ports; semantics are unchanged.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

var PAYLOAD_TYPE = "application/vnd.in-toto+json";
var STATEMENT_TYPE = "https://in-toto.io/Statement/v1";
var PREDICATE_TYPE = "https://szl.dev/GovernedAction/v1";
var VERDICTS = ["VERIFIED", "MISMATCH", "INCOMPLETE", "PENDING_SYNC",
                "UNSIGNED-LOCAL", "UNAVAILABLE"];

function utf8Encode(str) {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
  var outRaw = unescape(encodeURIComponent(str));
  var a = new Uint8Array(outRaw.length);
  for (var i = 0; i < outRaw.length; i++) a[i] = outRaw.charCodeAt(i);
  return a;
}
function utf8Decode(bytes) {
  if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(bytes);
  var s = "";
  for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
}
/* Strict base64 (S2.6 remediation): the acceptance set is identical to
 * Python base64.b64decode(validate=True) — alphabet chars only, padding
 * only at the very end (max 2), total length a multiple of 4. Browser atob
 * and Node Buffer BOTH silently accept embedded whitespace and tolerate
 * missing padding, which desynced what parsing accepted from what hashing
 * committed to (and diverged the JS engine from the Python reference).
 * Both paths now THROW on garbage; L0 turns the throw into UNAVAILABLE. */
var B64_RE = /^[A-Za-z0-9+/]*={0,2}$/;
function b64Decode(b64) {
  b64 = String(b64);
  if (!B64_RE.test(b64) || (b64.length % 4) !== 0) {
    throw new Error("strict base64 validation failed");
  }
  var at = (typeof atob !== "undefined") ? atob
    : function (s) { return Buffer.from(s, "base64").toString("binary"); };
  var bin = at(b64);
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function b64EncodeBytes(bytes) {
  if (typeof btoa !== "undefined") {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  return Buffer.from(bytes).toString("base64");
}
function hexEncode(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  }
  return out;
}

/* SHA-256 (RFC 6234), pure JS so demo tampering works identically in every
 * engine with zero network, zero WASM, and no dependence on secure-context
 * APIs. Returns a Uint8Array of 32 bytes. */
var SHA_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
function sha256(data) {
  var bitlen = data.length * 8;
  var hi = Math.floor(bitlen / 0x100000000);
  var lo = bitlen >>> 0;
  var total = (((data.length + 8) >> 6) << 6) + 64;
  var m = new Uint8Array(total);
  m.set(data);
  m[data.length] = 0x80;
  var dv = new DataView(m.buffer);
  dv.setUint32(total - 8, hi >>> 0, false);
  dv.setUint32(total - 4, lo >>> 0, false);
  var h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                           0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  var w = new Uint32Array(64);
  function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
  for (var off = 0; off < total; off += 64) {
    var msgD = new DataView(m.buffer, off, 64);
    for (var t = 0; t < 16; t++) w[t] = msgD.getUint32(t * 4, false);
    for (t = 16; t < 64; t++) {
      var a = w[t - 15], b = w[t - 2];
      var s0 = rr(a, 7) ^ rr(a, 18) ^ (a >>> 3);
      var s1 = rr(b, 17) ^ rr(b, 19) ^ (b >>> 10);
      var sum = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      w[t] = sum >>> 0;
    }
    var A = h[0], B = h[1], C = h[2], D = h[3], E = h[4], F = h[5], G = h[6], H = h[7];
    for (t = 0; t < 64; t++) {
      var S1 = rr(E, 6) ^ rr(E, 11) ^ rr(E, 25);
      var ch = (E & F) ^ (~E & G);
      var t1 = (H + S1 + ch + SHA_K[t] + w[t]) | 0;
      var S0 = rr(A, 2) ^ rr(A, 13) ^ rr(A, 22);
      var mj = (A & B) ^ (A & C) ^ (B & C);
      var t2 = (S0 + mj) | 0;
      H = G; G = F; F = E; E = (D + t1) | 0;
      D = C; C = B; B = A; A = (t1 + t2) | 0;
    }
    h[0] = (h[0] + A) | 0; h[1] = (h[1] + B) | 0; h[2] = (h[2] + C) | 0; h[3] = (h[3] + D) | 0;
    h[4] = (h[4] + E) | 0; h[5] = (h[5] + F) | 0; h[6] = (h[6] + G) | 0; h[7] = (h[7] + H) | 0;
  }
  var out = new Uint8Array(32);
  var odv = new DataView(out.buffer);
  for (var i = 0; i < 8; i++) odv.setUint32(i * 4, h[i] >>> 0, false);
  return out;
}
function sha256Hex(data) { return hexEncode(sha256(data)); }

function hexDecode(hex) {
  var out = new Uint8Array(hex.length >> 1);
  for (var i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return out;
}

SZLV.PAYLOAD_TYPE = PAYLOAD_TYPE;
SZLV.STATEMENT_TYPE = STATEMENT_TYPE;
SZLV.PREDICATE_TYPE = PREDICATE_TYPE;
SZLV.VERDICTS = VERDICTS;
SZLV.utf8Encode = utf8Encode;
SZLV.utf8Decode = utf8Decode;
SZLV.b64Decode = b64Decode;
SZLV.hexEncode = hexEncode;
SZLV.hexDecode = hexDecode;
SZLV.sha256 = sha256;
SZLV.sha256Hex = sha256Hex;
SZLV.b64EncodeBytes = b64EncodeBytes;

})(typeof globalThis !== "undefined" ? globalThis : this);
