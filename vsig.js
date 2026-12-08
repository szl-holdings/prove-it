/*
 * vsig.js — Ed25519 engine selection (WebCrypto first, pinned noble fallback), demo session key
 *
 * Prove It verifier module, split from reference/verifier_monolith.js.
 * Cross-file state lives ONLY on the shared SZLV namespace
 * (window.SZLV in the browser, globalThis.SZLV under Node tooling).
 * Leg bodies are verbatim ports; semantics are unchanged.
 */
(function (root) {
"use strict";
var SZLV = root.SZLV = root.SZLV || {};

var NOBLE_URL = "https://cdn.jsdelivr.net/npm/@noble/ed25519@3.2.0/+esm";
var NOBLE_VERSION = "3.2.0";
/* Integrity pin for the fallback engine (S2.6 remediation, finding #5 /
 * supply-chain note): the fallback module is fetched as TEXT and its
 * sha256 is checked against this compiled constant BEFORE any code is
 * imported. A poisoned CDN response (or any drift) fails closed to the
 * no-engine state; it is never executed. The exact bytes pinned here were
 * fetched twice from the URL above during remediation and matched on both
 * fetches (8395 bytes, jsDelivr Rollup v4.62.2 + esbuild v0.28.1 bundle).
 * The same constant is recorded in payload_v11/lib/receipt.py
 * (NOBLE_ED25519_3_2_0_ESM_SHA256). */
var NOBLE_ESM_SHA256 =
  "3cd57db4c6eab0c0bc5cad6d03e8962eed0d8aaa4ab39e45b67fce744b71d3a7";

async function nobleFetchText(url) {
  if (typeof fetch !== "function") {
    throw new Error("no fetch() available to retrieve the pinned fallback engine");
  }
  // Try a subresource-integrity-enforced fetch first (defense in depth in
  // browsers that honor the option); fall back to a plain text fetch — the
  // sha256 comparison below is the actual pin and runs in every engine.
  var resp = null;
  try {
    resp = await fetch(url, {
      integrity: "sha256-" +
        (typeof btoa !== "undefined"
          ? btoa(String.fromCharCode.apply(null, SZLV.hexDecode(NOBLE_ESM_SHA256)))
          : Buffer.from(SZLV.hexDecode(NOBLE_ESM_SHA256)).toString("base64")),
      cache: "force-cache", redirect: "follow", referrerPolicy: "no-referrer"
    });
  } catch (e) {
    resp = await fetch(url, { cache: "force-cache", redirect: "follow",
                              referrerPolicy: "no-referrer" });
  }
  if (!resp || !resp.ok) throw new Error("fallback engine fetch failed");
  var text = await resp.text();
  if (!text || text.indexOf("ed25519") === -1) {
    throw new Error("fallback engine response does not look like @noble/ed25519");
  }
  return text;
}

async function importPinnedNoble() {
  var text = await nobleFetchText(NOBLE_URL);
  var hex = SZLV.sha256Hex(SZLV.utf8Encode(text));
  if (hex !== NOBLE_ESM_SHA256) {
    throw new Error("fallback engine integrity mismatch: sha256 " +
      hex.slice(0, 16) + "\u2026 != pinned " + NOBLE_ESM_SHA256.slice(0, 16) +
      "\u2026 — refusing to import unpinned code");
  }
  if (typeof Blob === "undefined" || typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function") {
    throw new Error("blob-URL module import unsupported in this engine");
  }
  var blobUrl = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  try {
    return await import(/* @vite-ignore */ blobUrl);
  } finally {
    try { URL.revokeObjectURL(blobUrl); } catch (e) { /* best-effort */ }
  }
}

/* --- Ed25519 engine selection: native WebCrypto first, integrity-pinned
 * noble fallback --- */
async function detectEngine() {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle &&
        typeof crypto.subtle.generateKey === "function") {
      await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["verify"]);
      return { engine: "webcrypto", engineLabel: "native WebCrypto (Ed25519)", fallback: false };
    }
  } catch (e) { /* fall through to fallback */ }
  try {
    var noble = await importPinnedNoble();
    return {
      engine: "noble",
      engineLabel: "fallback @noble/ed25519 " + NOBLE_VERSION +
        " — integrity-pinned sha256:" + NOBLE_ESM_SHA256.slice(0, 8) +
        "\u2026 (independently audited JS)",
      fallback: true,
      noble: noble
    };
  } catch (err) {
    throw new Error("No signature engine available: native WebCrypto Ed25519 is missing and the integrity-pinned fallback could not load (" +
      String(err && err.message || err) + "). Hash-only verification remains available offline.");
  }
}

async function ed25519Verify(sigBytes, messageBytes, keyBytes, engineInfo) {
  if (engineInfo.engine === "webcrypto") {
    var key = await crypto.subtle.importKey(
      "raw", keyBytes, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, sigBytes, messageBytes);
  }
  var noble = engineInfo.noble;
  var verifyFn = noble.verifyAsync || noble.verify;
  return await verifyFn(sigBytes, messageBytes, keyBytes);
}

/* Demo key: minted in-page, never persisted, always labeled untrusted.
 * Exists so a visitor can watch a signed bundle reach VERIFIED without
 * any SZL infrastructure. */
async function demoGenerateKey(engineInfo) {
  if (engineInfo.engine === "webcrypto") {
    var kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    var rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
    return { keyid: "DEMO-KEY-UNTRUSTED", public_key_hex: SZLV.hexEncode(rawPub), nativePair: kp };
  }
  var noble = engineInfo.noble;
  var randFn = noble.utils.randomPrivateKey || noble.utils.randomSecretKey;
  var priv = randFn();
  var getPub = noble.getPublicKeyAsync || noble.getPublicKey;
  var pub = await getPub(priv);
  return { keyid: "DEMO-KEY-UNTRUSTED", public_key_hex: SZLV.hexEncode(pub), noblePriv: priv };
}

/* demoSign (S2.6 remediation): a signature without context binding is an
 * oracle for the S2.6 attack-4 splice/reorder class, so demoSign now
 * BINDS the bundle to a transcript context (signed per-envelope
 * prev_digest links + bundle transcript_id) BEFORE signing. Calling
 * demoSign on an already-bound bundle re-binds and re-signs; a signature
 * over payload bytes this function did not just produce can never linger. */
async function demoSign(bundle, demoKey, engineInfo) {
  var copy = JSON.parse(JSON.stringify(bundle));
  SZLV.bindTranscript(copy);
  for (var i = 0; i < copy.envelopes.length; i++) {
    var env = copy.envelopes[i];
    var pae = SZLV.buildPreimage(env.payloadType, SZLV.b64Decode(env.payload));
    var sig;
    if (engineInfo.engine === "webcrypto") {
      sig = new Uint8Array(await crypto.subtle.sign(
        { name: "Ed25519" }, demoKey.nativePair.privateKey, pae));
    } else {
      var noble = engineInfo.noble;
      var signFn = noble.signAsync || noble.sign;
      sig = await signFn(pae, demoKey.noblePriv);
    }
    env.signatures = [{ keyid: demoKey.keyid, sig: SZLV.hexEncode(sig) }];
  }
  return copy;
}

SZLV.detectEngine = detectEngine;
SZLV.ed25519Verify = ed25519Verify;
SZLV.demoGenerateKey = demoGenerateKey;
SZLV.demoSign = demoSign;
SZLV.NOBLE_ESM_SHA256 = NOBLE_ESM_SHA256;

})(typeof globalThis !== "undefined" ? globalThis : this);
