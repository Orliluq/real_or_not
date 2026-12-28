from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, field_validator


ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


class AnalysisStatus(str, Enum):
    QUEUED = "QUEUED"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    PARTIALLY_COMPLETED = "PARTIALLY_COMPLETED"
    FAILED = "FAILED"


class StageStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    SKIPPED = "skipped"
    FAILED = "failed"


class AnalysisStage(BaseModel):
    key: str
    label: str
    status: StageStatus = StageStatus.PENDING
    detail: str | None = None


class C2PAStatus(str, Enum):
    VERIFIED_CREDENTIALS = "VERIFIED CREDENTIALS"
    CREDENTIALS_FOUND_VALIDATION_INCOMPLETE = "CREDENTIALS FOUND — VALIDATION INCOMPLETE"
    UNTRUSTED_SIGNER = "UNTRUSTED SIGNER"
    INVALID_CREDENTIALS = "INVALID CREDENTIALS"
    NO_CREDENTIALS_FOUND = "NO CREDENTIALS FOUND"
    UNSUPPORTED_OR_ERROR = "UNSUPPORTED / ERROR"


class AIDetectionStatus(str, Enum):
    COMPLETED = "COMPLETED"
    AI_DETECTION_SKIPPED_BY_USER = "AI_DETECTION_SKIPPED_BY_USER"
    AI_DETECTION_NOT_CONFIGURED = "AI_DETECTION_NOT_CONFIGURED"
    AI_DETECTION_UNAVAILABLE = "AI_DETECTION_UNAVAILABLE"


class FinalAssessmentCategory(str, Enum):
    EVIDENCE_AVAILABLE = "Evidence available"
    LIMITED_EVIDENCE = "Limited evidence"
    INCOMPLETE_VERIFICATION = "Incomplete verification"
    CONFLICTING_SIGNALS = "Conflicting signals"
    ANALYSIS_UNAVAILABLE = "Analysis unavailable"


# --- API Request / Response Schemas ---


class PresignUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    mime_type: str = Field(..., description="Declared MIME type (image/jpeg, image/png, image/webp)")
    file_size: int = Field(..., gt=0, description="File size in bytes")

    @field_validator("mime_type")
    @classmethod
    def validate_mime(cls, v: str) -> str:
        normalized = v.strip().lower()
        if normalized == "image/jpg":
            normalized = "image/jpeg"
        if normalized not in ALLOWED_MIME_TYPES:
            raise ValueError(
                f"Unsupported MIME type '{v}'. Supported formats: JPEG, PNG, WebP."
            )
        return normalized


class PresignedPostData(BaseModel):
    url: str
    fields: dict[str, str]


class PresignUploadResponse(BaseModel):
    upload_id: str
    presigned_post: PresignedPostData
    upload_token: str
    expires_at: str
    max_file_size_bytes: int


class CreateAnalysisRequest(BaseModel):
    upload_id: str = Field(..., min_length=8, max_length=128)
    upload_token: str = Field(..., min_length=16)
    ai_consent: bool = Field(
        default=False,
        description="Explicit user authorization to send the image to Hugging Face Inference Providers",
    )


class CreateAnalysisResponse(BaseModel):
    analysis_id: str
    access_token: str
    status: AnalysisStatus
    created_at: str


# --- Module Results ---


class FileValidationResult(BaseModel):
    valid: bool
    detected_format: str
    detected_mime_type: str
    file_size_bytes: int
    width: int
    height: int
    color_mode: str
    pixel_count: int


class IntegrityResult(BaseModel):
    algorithm: str = "SHA-256"
    sha256_hex: str
    file_size_bytes: int
    explanation: str = (
        "SHA-256 provides a reproducible fingerprint of the analyzed file. "
        "It helps identify whether two files have identical contents, "
        "but does not establish who created the file or whether its contents are true."
    )


class PrivacyIndicators(BaseModel):
    gps_metadata_present: bool = False
    gps_coordinates_redacted: bool = False
    device_serial_present: bool = False
    device_serial_redacted: bool = False
    note: str = (
        "Precise GPS coordinates and device serial numbers are never exposed by default."
    )


class MetadataResult(BaseModel):
    file_format: str
    mime_type: str
    file_size_bytes: int
    width: int
    height: int
    color_mode: str
    camera_make: str | None = None
    camera_model: str | None = None
    software: str | None = None
    timestamps: dict[str, str] = Field(default_factory=dict)
    exif: dict[str, Any] = Field(default_factory=dict)
    iptc: dict[str, Any] = Field(default_factory=dict)
    xmp: dict[str, Any] = Field(default_factory=dict)
    metadata_status: str = Field(
        default="unavailable",
        description="One of: present, minimal, likely_stripped, unavailable",
    )
    metadata_status_explanation: str = ""
    privacy_indicators: PrivacyIndicators = Field(default_factory=PrivacyIndicators)
    available_evidence: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class C2PASigningInfo(BaseModel):
    issuer: str | None = None
    common_name: str | None = None
    algorithm: str | None = None
    time: str | None = None


class C2PAAction(BaseModel):
    action: str
    when: str | None = None
    software_agent: str | None = None
    digital_source_type: str | None = None
    parameters: dict[str, Any] | None = None


class C2PAIngredient(BaseModel):
    title: str | None = None
    format: str | None = None
    relationship: str | None = None
    instance_id: str | None = None


class C2PAResult(BaseModel):
    status: C2PAStatus
    manifest_present: bool = False
    active_manifest: str | None = None
    claim_generator: str | None = None
    claim_version: int | None = None
    title: str | None = None
    signing_info: C2PASigningInfo | None = None
    signature_valid: bool | None = None
    trust_chain_valid: bool | None = None
    creation_actions: list[C2PAAction] = Field(default_factory=list)
    editing_actions: list[C2PAAction] = Field(default_factory=list)
    ingredients: list[C2PAIngredient] = Field(default_factory=list)
    ai_assertions: list[dict[str, Any]] = Field(default_factory=list)
    provenance_references: list[str] = Field(default_factory=list)
    validation_errors: list[dict[str, str]] = Field(default_factory=list)
    validation_warnings: list[dict[str, str]] = Field(default_factory=list)
    tool_version: str | None = None
    spec_note: str = (
        "No C2PA credentials does not mean an image is fake. "
        "A valid C2PA manifest verifies provenance and credential integrity, "
        "not whether the depicted event actually happened."
    )
    explanation: str = ""
    raw_manifest_summary: dict[str, Any] | None = None


class AIRawLabelScore(BaseModel):
    label: str
    score: float


class AIDetectionResult(BaseModel):
    status: AIDetectionStatus
    user_consented: bool = False
    model_id: str | None = None
    model_version: str | None = None
    inference_provider: str | None = None
    predicted_class: str | None = None
    raw_model_score: float | None = None
    all_scores: list[AIRawLabelScore] = Field(default_factory=list)
    signal_description: str = "Detection unavailable."
    limitations: list[str] = Field(default_factory=list)
    error_reason: str | None = None


class FileOverview(BaseModel):
    file_format: str
    mime_type: str
    width: int
    height: int
    file_size_bytes: int
    color_mode: str
    analysis_timestamp: str
    sha256_hex: str


class TrustReport(BaseModel):
    report_version: str = "1.0"
    generated_at: str
    file_overview: FileOverview
    provenance_report: C2PAResult
    metadata_report: MetadataResult
    integrity_report: IntegrityResult
    ai_analysis: AIDetectionResult
    final_assessment_category: FinalAssessmentCategory
    final_assessment_summary: str
    evidence_highlights: list[str] = Field(default_factory=list)
    what_this_result_does_not_prove: list[str] = Field(default_factory=list)
    tool_versions: dict[str, str] = Field(default_factory=dict)


class AnalysisRecordResponse(BaseModel):
    analysis_id: str
    status: AnalysisStatus
    created_at: str
    updated_at: str
    ai_consent: bool
    source_file_deleted: bool = False
    stages: list[AnalysisStage] = Field(default_factory=list)
    completed_modules: list[str] = Field(default_factory=list)
    report: TrustReport | None = None
    error: str | None = None


class HealthResponse(BaseModel):
    status: str
    version: str
    mode: dict[str, str]
    dependencies: dict[str, Any]
