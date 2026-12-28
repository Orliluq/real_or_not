from __future__ import annotations

import httpx
import pytest
import respx

from app.core.config import Settings
from app.schemas.analysis import (
    AIDetectionResult,
    AIDetectionStatus,
    C2PAResult,
    C2PAStatus,
    FileValidationResult,
    FinalAssessmentCategory,
    IntegrityResult,
    MetadataResult,
)
from app.services.ai_detector import run_ai_detection
from app.services.trust_report import build_trust_report


@pytest.mark.asyncio
async def test_ai_detection_skipped_without_consent() -> None:
    settings = Settings(hf_token="hf_test_token")
    res = await run_ai_detection(b"\xff\xd8\xff", "image/jpeg", user_consented=False, settings=settings)
    assert res.status == AIDetectionStatus.AI_DETECTION_SKIPPED_BY_USER
    assert res.user_consented is False


@pytest.mark.asyncio
async def test_ai_detection_not_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("HF_TOKEN", raising=False)
    settings = Settings(hf_token="", hf_secret_arn="")
    res = await run_ai_detection(b"\xff\xd8\xff", "image/jpeg", user_consented=True, settings=settings)
    assert res.status == AIDetectionStatus.AI_DETECTION_NOT_CONFIGURED


@pytest.mark.asyncio
@respx.mock
async def test_ai_detection_success_synthetic_and_human() -> None:
    settings = Settings(
        hf_token="hf_test_token",
        hf_model_id="Ateeqq/ai-vs-human-image-detector",
        hf_model_version="60e8240691",
    )
    url = f"{settings.hf_api_base_url}/{settings.hf_model_id}"
    respx.post(url).mock(
        return_value=httpx.Response(
            200,
            json=[{"label": "ai", "score": 0.9912}, {"label": "hum", "score": 0.0088}],
        )
    )
    res = await run_ai_detection(b"\xff\xd8\xff", "image/jpeg", user_consented=True, settings=settings)
    assert res.status == AIDetectionStatus.COMPLETED
    assert res.predicted_class == "ai"
    assert res.raw_model_score == pytest.approx(0.9912, rel=1e-4)
    assert res.signal_description == "Model signal consistent with AI-generated imagery."
    assert len(res.limitations) >= 3


@pytest.mark.asyncio
@respx.mock
async def test_ai_detection_unavailable_on_http_503() -> None:
    settings = Settings(hf_token="hf_test_token")
    url = f"{settings.hf_api_base_url}/{settings.hf_model_id}"
    respx.post(url).mock(return_value=httpx.Response(503, json={"error": "Model loading"}))
    res = await run_ai_detection(b"\xff\xd8\xff", "image/jpeg", user_consented=True, settings=settings)
    assert res.status == AIDetectionStatus.AI_DETECTION_UNAVAILABLE
    assert res.signal_description == "Detection unavailable."
    assert res.error_reason is not None and "503" in res.error_reason


def test_trust_report_deterministic_assessment_and_serialization() -> None:
    settings = Settings()
    val = FileValidationResult(
        valid=True,
        detected_format="JPEG",
        detected_mime_type="image/jpeg",
        file_size_bytes=1234,
        width=100,
        height=100,
        color_mode="RGB",
        pixel_count=10000,
    )
    integrity = IntegrityResult(sha256_hex="a" * 64, file_size_bytes=1234)
    meta = MetadataResult(
        file_format="JPEG",
        mime_type="image/jpeg",
        file_size_bytes=1234,
        width=100,
        height=100,
        color_mode="RGB",
        metadata_status="present",
        exif={"Make": "Nikon"},
    )
    c2pa_tampered = C2PAResult(status=C2PAStatus.INVALID_CREDENTIALS, manifest_present=True)
    ai_skipped = AIDetectionResult(status=AIDetectionStatus.AI_DETECTION_SKIPPED_BY_USER)

    report = build_trust_report(val, integrity, meta, c2pa_tampered, ai_skipped, settings)
    assert report.final_assessment_category == FinalAssessmentCategory.CONFLICTING_SIGNALS
    assert len(report.what_this_result_does_not_prove) >= 5
    # Verify clean JSON round-trip serialization
    raw_json = report.model_dump_json()
    assert '"final_assessment_category":"Conflicting signals"' in raw_json
