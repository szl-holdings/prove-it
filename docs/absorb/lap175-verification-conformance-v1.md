# Absorb LAP175: offline verification-conformance foundation v1 (PROPOSE-ONLY)

Source: OUROBOROS LAP169 Kimi study absorb queue item 1 (prove-it common offline verification-conformance foundation).
Owner green light 2026-12-13 (~19:05Z): "open them". This PR is a SPEC + conformance suite; merge only when all checks green + receipt comment.

## Goal
One conformance contract that every estate offline verifier (prove-it in-browser verifier, szl-lake, szl-lineage-ledger verify, szl-energy-attest receipt checks) must satisfy, so a receipt verified in one surface is verifiable in all.

## Conformance requirements
- C1 Canonical form: receipts serialize as canonical JSON (sorted keys, no insignificant whitespace) before hashing; the hash input is exactly the bytes shown to the user.
- C2 Hash: sha256 everywhere; algorithm id printed in the receipt envelope.
- C3 Envelope: every receipt carries type (e.g. szl.ops-receipt/v1), version, created_utc, subject, payload_hash, signer id. Missing field = FAIL CLOSED, never defaulted.
- C4 Offline: verification performs zero network calls; a verifier that needs the network is labeled ONLINE and is not admissible as offline proof.
- C5 Challenge: verifier accepts a nonce and echoes it in the output, so a static screenshot cannot be replayed.
- C6 Readback: verifier prints the recomputed hash beside the claimed hash; mismatch prints MISMATCH in plain text and exits nonzero.
- C7 Secrets: keys/tokens are never printed; only key ids and statuses.
- C8 Determinism: same input bytes -> same output bytes on any machine (no timestamps inside the hashed payload).

## Conformance suite (to add under tests/)
- test_c1_canonical_json: known receipt -> expected sha256 vector.
- test_c3_missing_field_fails_closed: drop each envelope field, expect nonzero exit + FAIL CLOSED.
- test_c4_offline: run with network namespace blocked, expect pass.
- test_c5_nonce: two runs with different nonces produce different outputs.
- test_c6_tamper: flip one payload byte, expect MISMATCH + nonzero exit.

## Non-goals
No performance claims, no accuracy claims. Verification proves integrity and origin only.

Markers: PROPOSE-ONLY; LAP175; ABSORB_PROVE_IT; NO_MERGE_UNTIL_GREEN.