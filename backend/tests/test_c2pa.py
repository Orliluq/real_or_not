from __future__ import annotations

from pathlib import Path

from app.core.config import Settings
from app.services.c2pa_verifier import verify_c2pa
from app.schemas.analysis import C2PAStatus

FIXTURES = Path(__file__).parent / "fixtures"


def test_c2pa_absent_real_fixture() -> None:
    settings = Settings()
    raw = (FIXTURES / "earth_apollo17.jpg").read_bytes()
    res = verify_c2pa(raw, "JPEG", settings)
    assert res.status == C2PAStatus.NO_CREDENTIALS_FOUND
    assert res.manifest_present is False
    assert res.tool_version is not None and "0.29.1" in res.tool_version


def test_c2pa_untrusted_signer_real_fixture() -> None:
    settings = Settings(c2pa_trust_anchors_path="")
    raw = (FIXTURES / "C.jpg").read_bytes()
    res = verify_c2pa(raw, "JPEG", settings)
    assert res.status == C2PAStatus.UNTRUSTED_SIGNER
    assert res.manifest_present is True
    assert res.signature_valid is True
    assert res.trust_chain_valid is False
    assert res.claim_generator is not None
    assert len(res.creation_actions) >= 1


def test_c2pa_verified_with_trust_anchors_real_fixture() -> None:
    anchors = FIXTURES / "trust" / "anchors.pem"
    settings = Settings(c2pa_trust_anchors_path=str(anchors))
    raw = (FIXTURES / "C.jpg").read_bytes()
    res = verify_c2pa(raw, "JPEG", settings)
    assert res.status == C2PAStatus.VERIFIED_CREDENTIALS
    assert res.manifest_present is True
    assert res.signature_valid is True
    assert res.trust_chain_valid is True
    assert res.signing_info is not None
    assert res.signing_info.issuer == "C2PA Test Signing Cert"


def test_c2pa_invalid_tampered_asset_hash() -> None:
    settings = Settings(c2pa_trust_anchors_path=str(FIXTURES / "trust" / "anchors.pem"))
    raw = bytearray((FIXTURES / "C.jpg").read_bytes())
    # Flip bytes near the end of the JPEG image payload (after JUMBF manifest) to tamper pixels
    tamper_idx = len(raw) - 40
    raw[tamper_idx] ^= 0xFF
    raw[tamper_idx + 1] ^= 0xAA

    res = verify_c2pa(bytes(raw), "JPEG", settings)
    assert res.status == C2PAStatus.INVALID_CREDENTIALS
    assert res.manifest_present is True
    assert res.signature_valid is False
    assert any("mismatch" in e["code"].lower() for e in res.validation_errors)


def test_c2pa_adobe_verify_fixture_ingredients_and_actions() -> None:
    settings = Settings()
    raw = (FIXTURES / "verify.jpeg").read_bytes()
    res = verify_c2pa(raw, "JPEG", settings)
    assert res.manifest_present is True
    assert res.status in {C2PAStatus.UNTRUSTED_SIGNER, C2PAStatus.VERIFIED_CREDENTIALS}
    assert res.active_manifest is not None
    assert res.raw_manifest_summary is not None
