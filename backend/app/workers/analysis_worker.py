from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx

from app.core.config import Settings, get_settings
from app.core.logging import configure_logging, get_logger
from app.schemas.analysis import (
    AIDetectionStatus,
    AnalysisStatus,
    C2PAStatus,
    StageStatus,
)
from app.services.ai_detector import run_ai_detection
from app.services.c2pa_verifier import verify_c2pa
from app.services.integrity import compute_sha256
from app.services.metadata import extract_metadata
from app.services.repository import AnalysisRepository, build_repository, default_stages
from app.services.storage import StorageAdapter, build_storage_adapter
from app.services.trust_report import build_trust_report
from app.services.validation import FileValidationError, validate_image_bytes

logger = get_logger(__name__)


def _set_stage(
    stages: list[dict[str, Any]],
    key: str,
    status: StageStatus,
    detail: str | None = None,
) -> None:
    for stage in stages:
        if stage["key"] == key:
            stage["status"] = status.value
            if detail is not None:
                stage["detail"] = detail
            break


async def process_analysis_job(
    analysis_id: str,
    object_key: str,
    ai_consent: bool,
    settings: Settings | None = None,
    storage: StorageAdapter | None = None,
    repo: AnalysisRepository | None = None,
    http_client: httpx.AsyncClient | None = None,
) -> bool:
    """Execute the full asynchronous forensic analysis pipeline with idempotency & cleanup.

    Returns True if this invocation processed the job, False if skipped (duplicate delivery).
    """
    cfg = settings or get_settings()
    store = storage or build_storage_adapter(cfg)
    repository = repo or build_repository(cfg)

    # Idempotency guard: only one worker may transition QUEUED -> PROCESSING
    if not repository.claim_for_processing(analysis_id):
        logger.info(
            "Skipping duplicate or already-claimed analysis job",
            extra={"extra_fields": {"analysis_id": analysis_id}},
        )
        return False

    stages = default_stages(ai_consent)
    completed_modules: list[str] = []
    source_deleted = False

    try:
        # 1. Retrieve private object & validate binary signature/limits
        _set_stage(stages, "validating", StageStatus.IN_PROGRESS)
        repository.update_progress(analysis_id, stages, completed_modules)

        raw_bytes = store.get_object_bytes(object_key)
        validation = validate_image_bytes(
            raw_bytes,
            max_bytes=cfg.max_upload_bytes,
            max_pixels=cfg.max_image_pixels,
            max_dimension=cfg.max_image_dimension,
        )
        _set_stage(
            stages,
            "validating",
            StageStatus.COMPLETED,
            f"{validation.detected_format} {validation.width}×{validation.height}",
        )
        completed_modules.append("validation")
        repository.update_progress(analysis_id, stages, completed_modules)

        # 2. Metadata extraction
        _set_stage(stages, "extracting_metadata", StageStatus.IN_PROGRESS)
        repository.update_progress(analysis_id, stages, completed_modules)

        metadata = extract_metadata(
            raw_bytes,
            detected_format=validation.detected_format,
            mime_type=validation.detected_mime_type,
        )
        _set_stage(stages, "extracting_metadata", StageStatus.COMPLETED, metadata.metadata_status)
        completed_modules.append("metadata")
        repository.update_progress(analysis_id, stages, completed_modules)

        # 3. C2PA Content Credentials verification
        _set_stage(stages, "checking_c2pa", StageStatus.IN_PROGRESS)
        repository.update_progress(analysis_id, stages, completed_modules)

        c2pa = verify_c2pa(raw_bytes, validation.detected_format, cfg)
        _set_stage(stages, "checking_c2pa", StageStatus.COMPLETED, c2pa.status.value)
        completed_modules.append("c2pa")
        repository.update_progress(analysis_id, stages, completed_modules)

        # 4. SHA-256 integrity fingerprint
        _set_stage(stages, "calculating_sha256", StageStatus.IN_PROGRESS)
        repository.update_progress(analysis_id, stages, completed_modules)

        integrity = compute_sha256(raw_bytes)
        _set_stage(
            stages,
            "calculating_sha256",
            StageStatus.COMPLETED,
            f"{integrity.sha256_hex[:12]}…",
        )
        completed_modules.append("integrity")
        repository.update_progress(analysis_id, stages, completed_modules)

        # 5. Optional Hugging Face AI detection (strictly gated by explicit consent)
        if ai_consent:
            _set_stage(stages, "running_ai_detection", StageStatus.IN_PROGRESS)
            repository.update_progress(analysis_id, stages, completed_modules)

        ai_result = await run_ai_detection(
            data=raw_bytes,
            mime_type=validation.detected_mime_type,
            user_consented=ai_consent,
            settings=cfg,
            http_client=http_client,
        )
        if ai_result.status == AIDetectionStatus.COMPLETED:
            _set_stage(stages, "running_ai_detection", StageStatus.COMPLETED, ai_result.predicted_class)
        elif ai_result.status == AIDetectionStatus.AI_DETECTION_SKIPPED_BY_USER:
            _set_stage(stages, "running_ai_detection", StageStatus.SKIPPED, "Not authorized")
        else:
            _set_stage(stages, "running_ai_detection", StageStatus.FAILED, ai_result.status.value)
        completed_modules.append("ai_detection")
        repository.update_progress(analysis_id, stages, completed_modules)

        # 6. Assemble unified Trust Report
        _set_stage(stages, "preparing_trust_report", StageStatus.IN_PROGRESS)
        repository.update_progress(analysis_id, stages, completed_modules)

        report = build_trust_report(
            validation=validation,
            integrity=integrity,
            metadata=metadata,
            c2pa=c2pa,
            ai=ai_result,
            settings=cfg,
        )
        _set_stage(
            stages,
            "preparing_trust_report",
            StageStatus.COMPLETED,
            report.final_assessment_category.value,
        )
        completed_modules.append("trust_report")

        partial = (
            c2pa.status == C2PAStatus.UNSUPPORTED_OR_ERROR
            or (ai_consent and ai_result.status != AIDetectionStatus.COMPLETED)
        )
        final_status = (
            AnalysisStatus.PARTIALLY_COMPLETED if partial else AnalysisStatus.COMPLETED
        )

        # 7. Persist final Trust Report BEFORE deleting the source image so a persistence failure
        # never loses both the report and the source bytes needed to retry.
        repository.complete_analysis(
            analysis_id=analysis_id,
            status=final_status,
            stages=stages,
            completed_modules=completed_modules,
            report=report,
            source_file_deleted=False,
        )

        # 8. Delete source image immediately after report persistence (privacy by default).
        # Never overwrite an already-persisted COMPLETED report if cleanup transiently fails;
        # S3 24h lifecycle expiration acts as the fallback.
        try:
            source_deleted = store.delete_object(object_key)
            if source_deleted:
                repository.mark_source_deleted(analysis_id)
        except Exception as cleanup_exc:
            logger.warning(
                "Post-completion source cleanup failed; report remains persisted",
                extra={
                    "extra_fields": {
                        "analysis_id": analysis_id,
                        "error": type(cleanup_exc).__name__,
                    }
                },
            )

        logger.info(
            "Analysis completed",
            extra={
                "extra_fields": {
                    "analysis_id": analysis_id,
                    "status": final_status.value,
                    "source_file_deleted": source_deleted,
                }
            },
        )
        return True

    except FileValidationError as exc:
        _set_stage(stages, "validating", StageStatus.FAILED, exc.code)
        source_deleted = store.delete_object(object_key)
        repository.fail_analysis(
            analysis_id=analysis_id,
            error_message=exc.message,
            stages=stages,
            source_file_deleted=source_deleted,
        )
        return True
    except FileNotFoundError:
        _set_stage(stages, "validating", StageStatus.FAILED, "OBJECT_NOT_FOUND")
        repository.fail_analysis(
            analysis_id=analysis_id,
            error_message="Uploaded source image could not be retrieved from storage.",
            stages=stages,
            source_file_deleted=False,
        )
        return True
    except Exception as exc:
        logger.error(
            "Unexpected error during analysis job",
            extra={"extra_fields": {"analysis_id": analysis_id, "error": type(exc).__name__}},
        )
        source_deleted = store.delete_object(object_key)
        repository.fail_analysis(
            analysis_id=analysis_id,
            error_message="An internal processing error occurred while analyzing the file.",
            stages=stages,
            source_file_deleted=source_deleted,
        )
        return True


def lambda_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """AWS Lambda SQS event entrypoint for the Analysis Worker container."""
    cfg = get_settings()
    configure_logging(cfg.log_level)
    records = event.get("Records") or []
    batch_item_failures: list[dict[str, str]] = []

    for record in records:
        msg_id = str(record.get("messageId", ""))
        try:
            payload = json.loads(record.get("body", "{}"))
            analysis_id = str(payload["analysis_id"])
            object_key = str(payload["object_key"])
            ai_consent = bool(payload.get("ai_consent", False))
            asyncio.run(process_analysis_job(analysis_id, object_key, ai_consent, settings=cfg))
        except Exception as exc:
            logger.error(
                "Failed to process SQS record",
                extra={"extra_fields": {"message_id": msg_id, "error": type(exc).__name__}},
            )
            if msg_id:
                batch_item_failures.append({"itemIdentifier": msg_id})

    return {"batchItemFailures": batch_item_failures}
