from __future__ import annotations

from datetime import datetime, timezone

import PIL

from app.core.config import Settings
from app.schemas.analysis import (
    AIDetectionResult,
    AIDetectionStatus,
    C2PAResult,
    C2PAStatus,
    FileOverview,
    FileValidationResult,
    FinalAssessmentCategory,
    IntegrityResult,
    MetadataResult,
    TrustReport,
)

WHAT_THIS_RESULT_DOES_NOT_PROVE = [
    "Metadata can be modified, fabricated, or removed during normal sharing or editing.",
    "C2PA Content Credentials verify provenance and credential integrity, not whether the depicted event actually happened.",
    "SHA-256 hashes establish exact file identity, not who created the file or whether its contents are genuine.",
    "Experimental AI detectors can produce both false positives and false negatives, especially after compression or edits.",
    "Missing C2PA credentials or missing EXIF metadata do not imply that an image is synthetic or manipulated.",
]


def _determine_assessment(
    c2pa: C2PAResult,
    metadata: MetadataResult,
    ai: AIDetectionResult,
) -> tuple[FinalAssessmentCategory, str, list[str]]:
    """Deterministic, evidence-based summary with zero arbitrary numeric trust scores."""
    highlights: list[str] = []

    ai_says_synthetic = (
        ai.status == AIDetectionStatus.COMPLETED
        and ai.signal_description == "Model signal consistent with AI-generated imagery."
    )
    ai_says_non_synthetic = (
        ai.status == AIDetectionStatus.COMPLETED
        and ai.signal_description == "Model signal consistent with non-synthetic imagery."
    )
    c2pa_has_ai_assertion = len(c2pa.ai_assertions) > 0

    if c2pa.status == C2PAStatus.VERIFIED_CREDENTIALS:
        highlights.append("C2PA Content Credentials verified with valid signature and trust chain.")
    elif c2pa.status == C2PAStatus.UNTRUSTED_SIGNER:
        highlights.append(
            "C2PA manifest signature is cryptographically valid, but signer trust is not established."
        )
    elif c2pa.status == C2PAStatus.INVALID_CREDENTIALS:
        highlights.append(
            "C2PA manifest failed validation (signature or asset-hash mismatch detected)."
        )
    elif c2pa.status == C2PAStatus.CREDENTIALS_FOUND_VALIDATION_INCOMPLETE:
        highlights.append("C2PA manifest found, but validation could not be completed.")
    elif c2pa.status == C2PAStatus.NO_CREDENTIALS_FOUND:
        highlights.append("No C2PA Content Credentials found in this file.")
    else:
        highlights.append("C2PA verification could not be completed due to a parser or format error.")

    if metadata.metadata_status == "present":
        highlights.append(
            f"Embedded metadata extracted ({len(metadata.exif)} EXIF/container fields, {len(metadata.xmp)} XMP fields)."
        )
    elif metadata.metadata_status == "likely_stripped":
        highlights.append("Minimal metadata present with indicators of stripping or re-encoding.")
    else:
        highlights.append("Little or no embedded EXIF/XMP metadata is available.")

    if ai.status == AIDetectionStatus.COMPLETED:
        highlights.append(
            f"Experimental AI model ({ai.model_id}) reported '{ai.predicted_class}' "
            f"(raw score {ai.raw_model_score:.4f}): {ai.signal_description}"
        )
    elif ai.status == AIDetectionStatus.AI_DETECTION_SKIPPED_BY_USER:
        highlights.append("External AI detection was skipped (user did not authorize external inference).")
    elif ai.status == AIDetectionStatus.AI_DETECTION_NOT_CONFIGURED:
        highlights.append("External AI detection is not configured on this server.")
    else:
        highlights.append(f"External AI detection was unavailable ({ai.error_reason or 'provider error'}).")

    # 1. Conflicting signals: e.g., invalid/tampered C2PA, or verified non-AI C2PA vs AI synthetic signal,
    #    or C2PA declares AI generation while detector says non-synthetic
    if c2pa.status == C2PAStatus.INVALID_CREDENTIALS:
        return (
            FinalAssessmentCategory.CONFLICTING_SIGNALS,
            "Conflicting or tampered provenance signals were detected: the embedded C2PA manifest failed "
            "integrity validation. Inspect the C2PA validation errors and metadata carefully.",
            highlights,
        )

    if c2pa.status == C2PAStatus.VERIFIED_CREDENTIALS and not c2pa_has_ai_assertion and ai_says_synthetic:
        return (
            FinalAssessmentCategory.CONFLICTING_SIGNALS,
            "Signals conflict: verified C2PA credentials without generative-AI assertions are present, "
            "yet the experimental AI detector emitted a signal consistent with synthetic imagery.",
            highlights,
        )

    if c2pa_has_ai_assertion and ai_says_non_synthetic:
        return (
            FinalAssessmentCategory.CONFLICTING_SIGNALS,
            "Signals conflict: embedded C2PA assertions reference algorithmic/AI media, "
            "while the experimental AI detector emitted a non-synthetic signal.",
            highlights,
        )

    # 2. Analysis unavailable: C2PA errored and AI unavailable/not configured
    if c2pa.status == C2PAStatus.UNSUPPORTED_OR_ERROR and ai.status in {
        AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
        AIDetectionStatus.AI_DETECTION_NOT_CONFIGURED,
    }:
        return (
            FinalAssessmentCategory.ANALYSIS_UNAVAILABLE,
            "Core provenance and AI verification modules could not complete. Only file validation, "
            "SHA-256 fingerprint, and basic metadata were obtained.",
            highlights,
        )

    # 3. Incomplete verification: C2PA untrusted/incomplete OR user authorized AI but provider failed
    if c2pa.status in {
        C2PAStatus.UNTRUSTED_SIGNER,
        C2PAStatus.CREDENTIALS_FOUND_VALIDATION_INCOMPLETE,
        C2PAStatus.UNSUPPORTED_OR_ERROR,
    } or (ai.user_consented and ai.status != AIDetectionStatus.COMPLETED):
        return (
            FinalAssessmentCategory.INCOMPLETE_VERIFICATION,
            "Partial technical evidence was collected, but one or more verification steps could not be "
            "fully established (for example, an untrusted C2PA signing certificate or unavailable AI provider).",
            highlights,
        )

    # 4. Evidence available: Verified C2PA credentials OR rich metadata + completed AI signal
    if c2pa.status == C2PAStatus.VERIFIED_CREDENTIALS:
        return (
            FinalAssessmentCategory.EVIDENCE_AVAILABLE,
            "Verified C2PA provenance credentials and file-level technical evidence are available. "
            "Review the signer, creation/editing actions, and limitations before drawing conclusions.",
            highlights,
        )

    if metadata.metadata_status == "present" and ai.status == AIDetectionStatus.COMPLETED:
        return (
            FinalAssessmentCategory.EVIDENCE_AVAILABLE,
            "File integrity, embedded metadata, and experimental AI classification signals were collected. "
            "No C2PA credentials were present to cryptographically verify provenance.",
            highlights,
        )

    # 5. Limited evidence: No C2PA and sparse metadata / skipped AI
    return (
        FinalAssessmentCategory.LIMITED_EVIDENCE,
        "Only limited technical evidence is available in this file (no C2PA credentials and minimal "
        "or absent provenance signals). Absence of evidence does not prove the image is fake.",
        highlights,
    )


def build_trust_report(
    validation: FileValidationResult,
    integrity: IntegrityResult,
    metadata: MetadataResult,
    c2pa: C2PAResult,
    ai: AIDetectionResult,
    settings: Settings,
) -> TrustReport:
    now_iso = datetime.now(timezone.utc).isoformat()
    category, summary, highlights = _determine_assessment(c2pa, metadata, ai)

    overview = FileOverview(
        file_format=validation.detected_format,
        mime_type=validation.detected_mime_type,
        width=validation.width,
        height=validation.height,
        file_size_bytes=validation.file_size_bytes,
        color_mode=validation.color_mode,
        analysis_timestamp=now_iso,
        sha256_hex=integrity.sha256_hex,
    )

    tool_versions = {
        "backend": settings.app_version,
        "pillow": PIL.__version__,
        "c2patool": c2pa.tool_version or "unavailable",
        "ai_model": (
            f"{ai.model_id}@{ai.model_version}"
            if ai.model_id and ai.model_version
            else (ai.model_id or "none")
        ),
    }

    return TrustReport(
        report_version="1.0",
        generated_at=now_iso,
        file_overview=overview,
        provenance_report=c2pa,
        metadata_report=metadata,
        integrity_report=integrity,
        ai_analysis=ai,
        final_assessment_category=category,
        final_assessment_summary=summary,
        evidence_highlights=highlights,
        what_this_result_does_not_prove=list(WHAT_THIS_RESULT_DOES_NOT_PROVE),
        tool_versions=tool_versions,
    )
