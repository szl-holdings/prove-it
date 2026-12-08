#!/usr/bin/env python3
"""gen_fixtures.py — emit the four Prove It demo bundles (stdlib only).

Uses payload_v11/lib/receipt.py (the reference implementation) so the
browser verifier is checked against the SAME leg semantics:

    L0 structural  -> UNAVAILABLE   (malformed != forged; fail-stop)
    L1 signatures  -> UNSIGNED-LOCAL (soft; no persistent signer in v1)
    L2 statement   -> MISMATCH      (fail-stop)
    L3 predicate   -> MISMATCH      (fail-stop)
    L4 hash chain  -> MISMATCH      (fail-stop, position named)
    L5 evidence    -> INCOMPLETE    (fail-stop; even if all crypto legs pass)
    L6 sync        -> PENDING_SYNC  (soft)
    soft-state precedence: UNSIGNED-LOCAL > PENDING_SYNC > VERIFIED

Fixtures emitted into this directory:
    valid_bundle.json            -> UNSIGNED-LOCAL (valid, unsigned, hash-only)
    tampered_bundle.json         -> MISMATCH  (one hex digit flipped, JSON valid)
    missing_evidence_bundle.json -> INCOMPLETE (obligations unmet)
    malformed_bundle.json        -> UNAVAILABLE (undecodable payload)

Every fixture file is itself valid JSON (a loadable bundle object); the
malformation in malformed_bundle.json lives at the receipt level, where
the verifier's L0 leg must catch it.

Run: python3 fixtures/gen_fixtures.py
Exits 0 only when receipt.verify_bundle produces the expected verdict
for all four fixtures.
"""

from __future__ import annotations

import base64
import copy
import hashlib
import json
import os
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
DEFAULT_LIB = HERE.parents[1] / "payload_v11" / "lib"
LIB = pathlib.Path(os.environ.get("SZL_PAYLOAD_LIB", str(DEFAULT_LIB))).resolve()
if not (LIB / "receipt.py").is_file():
    print(f"error: receipt.py not found at {LIB} (set SZL_PAYLOAD_LIB)", file=sys.stderr)
    raise SystemExit(2)
sys.path.insert(0, str(LIB))

from receipt import (  # noqa: E402
    SELF_AUDIT_OBLIGATIONS,
    emit_self_audit_receipt,
    envelope_content_digest,
    verify_bundle,
)


def build_self_audit_bundle() -> tuple[dict, dict]:
    """Same construction as payload_v11/tools/verify_bundle.py."""
    digests = {f"agent_reports/{n}.md": hashlib.sha256(n.encode()).hexdigest()
               for n in ("fe1_surfaces_design", "fe2_demo_experience",
                         "be1_platform", "be2_models_kernels")}
    receipt = emit_self_audit_receipt(
        thread_digest=hashlib.sha256(b"conversation.jsonl").hexdigest(),
        report_digests=digests,
        gate_exit_codes={"lexicon_gate": 1, "release_gate": 1, "spaces_gate": 1},
        tool_versions={"szl_yaml": "1.0", "receipt": "1.0", "ledgers": "1.0"},
    )
    env = receipt["envelope"]
    evidence = {
        "thread_digest": hashlib.sha256(b"conversation.jsonl").hexdigest(),
        "report_digests": hashlib.sha256(
            ",".join(sorted(digests.values())).encode()).hexdigest(),
        "gate_exit_codes": hashlib.sha256(b"1,1,1").hexdigest(),
    }
    # emit_self_audit_receipt transcript-binds its envelope at emission
    # (predicate transcript_id + prev_digest anchor, collateral prev_digest
    # on the envelope); the bundle wrapper carries the same transcript id.
    bundle = {
        "envelopes": [env],
        "chain_digests": [envelope_content_digest(env)],
        "evidence": evidence,
        "obligations": list(SELF_AUDIT_OBLIGATIONS),
        "sync": {"remote_ack": None},
        "transcript_id": receipt["transcript_id"],
    }
    return bundle, receipt


def tamper_one_hex_digit(bundle: dict) -> dict:
    """Flip one hex digit inside the payload; the JSON stays valid.

    Structure parses, L0-L3 pass, and the L4 chain leg is what must catch
    it — the same tamper as verify_bundle.py --tamper.
    """
    tampered = copy.deepcopy(bundle)
    raw = base64.b64decode(tampered["envelopes"][0]["payload"]).decode()
    anchor = raw.index('"thread_digest_sha256":"') + len('"thread_digest_sha256":"')
    pos = anchor + 3
    raw = raw[:pos] + ("1" if raw[pos] != "1" else "0") + raw[pos + 1:]
    tampered["envelopes"][0]["payload"] = base64.b64encode(raw.encode()).decode()
    return tampered


def make_malformed(bundle: dict) -> dict:
    """Valid base64, undecodable JSON: malformed != forged => UNAVAILABLE."""
    broken = copy.deepcopy(bundle)
    broken["envelopes"][0]["payload"] = base64.b64encode(
        b'{"_type": "https://in-toto.io/Statement/v1", "predicate":'
    ).decode()
    return broken


def main() -> int:
    bundle, receipt = build_self_audit_bundle()

    fixtures = [
        ("valid_bundle.json", bundle, "UNSIGNED-LOCAL",
         "Valid self-audit bundle. No persistent signer exists yet, so the "
         "honest verdict is UNSIGNED-LOCAL: integrity is checked by hash only."),
        ("tampered_bundle.json", tamper_one_hex_digit(bundle), "MISMATCH",
         "One hex digit flipped inside the payload. JSON still parses; the "
         "hash-chain leg must name the break position."),
        ("missing_evidence_bundle.json",
         {**copy.deepcopy(bundle),
          "evidence": {"thread_digest": bundle["evidence"]["thread_digest"]}},
         "INCOMPLETE",
         "Two evidence obligations removed. Every integrity leg passes; the "
         "verdict must still be INCOMPLETE. Missing evidence never passes."),
        ("malformed_bundle.json", make_malformed(bundle), "UNAVAILABLE",
         "Payload is valid base64 of truncated JSON. Malformed is not "
         "forged; L0 must stop the run with UNAVAILABLE."),
    ]

    failures = 0
    for filename, fx_bundle, expected, note in fixtures:
        for key in ("_statement",):
            for env in fx_bundle.get("envelopes", []):
                env.pop(key, None)
        fx_bundle["demo_label"] = filename.replace("_bundle.json", "").replace("_", "-")
        fx_bundle["demo_expected_verdict"] = expected
        fx_bundle["demo_note"] = note
        fx_bundle["demo_receipt_status"] = receipt["status"]
        result = verify_bundle(copy.deepcopy(fx_bundle))
        got = result["verdict"]
        ok = got == expected
        failures += 0 if ok else 1
        mark = "ok" if ok else "ZERO-BANDAID FAILURE"
        print(f"{filename}: expected {expected}, got {got} — {mark}")
        out = HERE / filename
        out.write_text(json.dumps(fx_bundle, indent=2, sort_keys=True) + "\n")
        print(f"  wrote {out}")

    # PAE demo line for the valid fixture (mirrors verify_bundle.py --pae-demo):
    env = bundle["envelopes"][0]
    body = base64.b64decode(env["payload"])
    pt = env["payloadType"].encode()
    pae = (b"DSSEv1 " + str(len(pt)).encode() + b" " + pt + b" "
           + str(len(body)).encode() + b" " + body)
    print(f"PAE preimage head: {pae[:64]!r}")
    print(f"LEN uses decoded payload bytes: {len(body)} "
          f"(base64 length {len(env['payload'])} would be a signature-verify bypass)")

    if failures:
        print(f"gen_fixtures: {failures} fixture(s) failed their expected verdict")
        return 1
    print("gen_fixtures: all 4 fixtures verified against receipt.py semantics")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
