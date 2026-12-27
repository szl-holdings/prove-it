# prove-it (GitHub backing repo: WIRED)

Operational GitHub-side source mirror of the Hugging Face Space [SZLHOLDINGS/prove-it](https://huggingface.co/spaces/SZLHOLDINGS/prove-it), wired by the estate wiring lap on 2026-12-08. This repo carries the Space frontend, backend and Dockerfile so the app builds and runs from GitHub, aligned with the live Space.

## Scope and data boundary

Prove It verifies an a11oy receipt bundle entirely in the browser, with no account, no upload, and no server round-trip. A service worker counts every network request, and the stated counter is `0 network requests during verification`. The excerpt does not establish a non-clinical designation or patient-data/PHI restrictions; those properties are UNKNOWN.

## Run it

- ```bash
docker build -t prove-it . && docker run -p 7860:7860 prove-it
## What this is NOT

- It is not a server-side verification service.
- It does not pass a bundle with missing evidence; the verdict is `INCOMPLETE`.
- It does not classify an unreadable bundle as forged or as a security failure; the verdict is `UNAVAILABLE`.
- It does not silently treat pending synchronization as synced; `PENDING_SYNC` remains visible.
- Verification does not prove accuracy or performance; it proves integrity and origin.

```
- Live instance: https://huggingface.co/spaces/SZLHOLDINGS/prove-it

## Alignment facts

- Text files mirrored from the Space tree: 41
- Skipped (binary or >256KB): Dockerfile, default.conf. Binaries remain on the Space; nothing was fabricated to fill them.
- Alignment receipt: SZLHOLDINGS/wave-logs mesh/2026-12-08/ouroboros/github-wiring-lap/

## Original backing README (verbatim, preserved)

> # prove-it
> Backing repo for HF Space SZLHOLDINGS/prove-it (szl-holdings estate alignment, LAP133 fire)

## Space card (from the Space README)

---
title: Prove It
emoji: "\U0001F9EA"
colorFrom: gray
colorTo: green
sdk: docker
app_port: 7860
app_file: index.html
pinned: false
license: apache-2.0
---

<!-- SZL-ESTATE-CARD:v2:START -->
<p align="center"><a href="https://a-11-oy.com/"><img src="https://huggingface.co/spaces/SZLHOLDINGS/README/resolve/main/assets/estate-banner-v2.svg" alt="SZL Holdings — governed, receipted, verifiable" width="100%"></a></p>
<p align="center">
  <a href="https://github.com/szl-holdings/.github/tree/main/doctrine"><img src="https://img.shields.io/badge/doctrine-v11%20LOCKED-0B1F3A?style=flat-square" alt="doctrine v11"></a>
  <a href="https://a-11-oy.com/"><img src="https://img.shields.io/badge/evidence%20wall-LIVE%20%C2%B7%20verify%20in%20browser-3AF4C8?style=flat-square" alt="live evidence wall"></a>
  <a href="https://huggingface.co/datasets/SZLHOLDINGS/szl-lake"><img src="https://img.shields.io/badge/szl--lake-offline%20verifiable-C9B787?style=flat-square" alt="szl-lake offline verifiable"></a>
  <a href="https://huggingface.co/spaces/SZLHOLDINGS/szl-constellation"><img src="https://img.shields.io/badge/estate%20map-constellation-5B8DEE?style=flat-square" alt="constellation estate map"></a>
</p>
<p align="center"><sub>Part of the <a href="https://huggingface.co/SZLHOLDINGS">SZL Holdings</a> governed estate — claims are designed to carry checkable receipts. Verification proves integrity &amp; origin, never accuracy or performance. <strong>Control before action. Evidence after.</strong></sub></p>
<!-- SZL-ESTATE-CARD:v2:END -->


# Prove It — offline, in-browser receipt verification
<!-- HOLO3D:v1 -->
## SZL Holo-Stats 3D

![SZL Holo-Stats 3D](assets/holo_stats_3d.svg)

*Live hub metrics, isometric holo render, geometrically non-overlapping, 2026-11-26T23:32Z. Receipts: SZLHOLDINGS/wave-logs mesh/2026-11-26/ouroboros/holo3d-cards/*

<p align="center"><img src="https://huggingface.co/spaces/SZLHOLDINGS/prove-it/resolve/main/holo/banner.svg" alt="SZL Holo Banner"></p>


A static page that verifies an a11oy receipt bundle **entirely in your browser**:
no account, no upload, no server round-trip. The page registers a service worker
that counts every network request, so the claim "verification is offline" is
proven by a counter (`0 network requests during verification`), not asserted.

## What it does

- **Fail-closed checks L0–L7**, same semantics as the reference verifier
  (`receipt.py` / `verify_bundle` in the payload): structure, signatures,
  statement layer, action-record rules, hash chain (break position named),
  evidence obligations (missing evidence ⇒ `INCOMPLETE`, never pass), sync
  state (`PENDING_SYNC` visible, never silently synced), and report export.
- **Six verdict states only:** `VERIFIED / MISMATCH / INCOMPLETE / PENDING_SYNC /
  UNSIGNED-LOCAL / UNAVAILABLE`. Malformed is not forged; an unreadable bundle
  is `UNAVAILABLE`, not a security failure.
- **Signature engine honesty:** native WebCrypto Ed25519 when available; a
  visible banner appears when the pinned `@noble/ed25519@3.2.0` fallback is in
  use. The signature preimage length field is computed over the **decoded
  payload bytes — never the base64 text length** (a length-over-base64 verifier
  is open to a signature bypass).
- **The hero is the verifier:** flip one byte, watch `MISMATCH` name the
  position. A 13-step guided tour walks the full buyer test; the sandbox takes
  any bundle you drop in.
- **Article 12 logging conformance profile export:** one click produces a
  per-field JSON report (`PASS` / `INCOMPLETE` / `UNKNOWN` — a field never
  silently passes). The report states the six-month retention floor and that
  applicability, classification, and deployer obligations are customer-specific.
- **Trust-anchor honesty:** the page displays the key fingerprint discipline
  (three independent publication channels) and labels any in-page demo key
  `DEMO-KEY-UNTRUSTED`. Today the demo fixtures are unsigned — key management
  has not landed — so demo verdicts are hash-checked and honestly labeled
  `UNSIGNED-LOCAL`.

## Files

| File | Role |
|---|---|
| `index.html` | The whole app: KANCHAY tokens, hero verifier, 13-step guided tour, sandbox. Zero build step. |
| `verifier.js` | Vanilla-JS verifier, legs L0–L7, WebCrypto Ed25519 + pinned noble fallback, pure-JS SHA-256 for demo tampering. |
| `article12.js` | Article 12 logging conformance profile report builder + JSON download. |
| `sw.js` | Service worker: request counter (the offline proof), simulated-offline block, asset cache for disconnected reloads. |
| `fixtures/gen_fixtures.py` | Stdlib-only generator for the four demo bundles, checked against the reference verifier semantics. |
| `fixtures/*.json` | `valid` (UNSIGNED-LOCAL), `tampered` (MISMATCH), `missing_evidence` (INCOMPLETE), `malformed` (UNAVAILABLE). |
| `fixtures/crosscheck_js.js` | Node harness proving the JS verifier matches the reference verdicts on every fixture. |
| `check_lexicon.py` | Demo-copy gate: fails if banned words reach any user-facing string. |
| `BUILD_LOG.md` | Real run outputs of every check above. |

## Local run

Any static file server works:

```
python3 -m http.server 8000
# open http://localhost:8000
```

## Source binding

This Hugging Face Space repository is the canonical public source for this
static application. The runtime source tree was observed at immutable revision
[`4c43d85d03bd42828b93cf45adb274f7e5213ec5`](https://huggingface.co/spaces/SZLHOLDINGS/prove-it/tree/4c43d85d03bd42828b93cf45adb274f7e5213ec5).
No external GitHub source repository has been identified. See
[`SPACE_SOURCE_BINDING.json`](./SPACE_SOURCE_BINDING.json) for the
machine-readable scope and claim boundary.

The binding identifies repository source bytes. It does not by itself prove a
build workflow, deployment completion, served-byte identity, persistence, or
production readiness.

## The one sentence in the footer

A signature proves integrity and signer identity, not factual truth.


---

## SZL estate showcase card

# prove it

A receipt-bearing dataset of the [SZL Holdings](https://huggingface.co/SZLHOLDINGS) estate: every artifact family carries its dated audit and source links.

- **Repo:** [SZLHOLDINGS/prove-it](https://huggingface.co/spaces/SZLHOLDINGS/prove-it)
- **Canonical source:** https://github.com/szl-holdings (org)

<p><img src="assets/szl-card/mesh-receipts.svg" alt="Receipt families" width="720" /></p>

<!-- szl:showcase-card v1 generated 2026-11-20T06:17:02Z by szl-holdings/estate-cards weaver v0.1.0 -->

<sub>Generated by the [estate-cards weaver](https://github.com/szl-holdings/estate-cards) (stdlib Python, deterministic SVG, KANCHAY palette). Numbers labeled MEASURED/REPORTED/UNKNOWN with capture time 2026-11-20T06:17:02Z UTC; verify at source. Card id 04b1d5605868a83f.</sub>
