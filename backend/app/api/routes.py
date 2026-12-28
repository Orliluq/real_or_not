from __future__ import annotations

from collections.abc import AsyncIterator
import time
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from starlette.datastructures import UploadFile as StarletteUploadFile
from starlette.formparsers import MultiPartParser

from app.core.config import Settings, get_settings
from app.core.logging import get_logger
from app.core.security import (
    generate_secure_token,
    hash_token,
    sign_upload_token,
    verify_token_hash,
    verify_upload_token,
)
from app.schemas.analysis import (
    AnalysisRecordResponse,
    AnalysisStage,
    AnalysisStatus,
    CreateAnalysisRequest,
    CreateAnalysisResponse,
    HealthResponse,
    PresignUploadRequest,
    PresignUploadResponse,
    TrustReport,
)
from app.services.c2pa_verifier import get_c2patool_version
from app.services.queue import LocalAsyncQueueAdapter, QueueAdapter, SQSQueueAdapter
from app.services.repository import AnalysisRepository, build_repository
from app.services.storage import LocalStorageAdapter, StorageAdapter, build_storage_adapter
from app.services.validation import detect_magic_format
from app.workers.analysis_worker import process_analysis_job

logger = get_logger(__name__)
router = APIRouter()


def get_storage(request: Request) -> StorageAdapter:
    if not hasattr(request.app.state, "storage") or request.app.state.storage is None:
        request.app.state.storage = build_storage_adapter(get_settings())
    return request.app.state.storage


def get_repo(request: Request) -> AnalysisRepository:
    if not hasattr(request.app.state, "repository") or request.app.state.repository is None:
        request.app.state.repository = build_repository(get_settings())
    return request.app.state.repository


def get_queue(request: Request) -> QueueAdapter:
    if not hasattr(request.app.state, "queue") or request.app.state.queue is None:
        settings = get_settings()
        if settings.queue_backend == "aws":
            request.app.state.queue = SQSQueueAdapter(settings)
        else:
            storage = get_storage(request)
            repo = get_repo(request)

            async def _local_worker(analysis_id: str, object_key: str, ai_consent: bool) -> None:
                await process_analysis_job(
                    analysis_id=analysis_id,
                    object_key=object_key,
                    ai_consent=ai_consent,
                    settings=settings,
                    storage=storage,
                    repo=repo,
                )

            request.app.state.queue = LocalAsyncQueueAdapter(_local_worker)
    return request.app.state.queue


def _extract_bearer_token(
    authorization: str | None = Header(default=None),
    x_analysis_token: str | None = Header(default=None),
) -> str:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    if x_analysis_token:
        return x_analysis_token.strip()
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing analysis access token.",
    )


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service health and dependency availability without exposing secrets."""
    c2pa_bin = settings.resolve_c2patool_path()
    c2pa_ver = get_c2patool_version(c2pa_bin)
    hf_configured = bool(settings.hf_model_id and (settings.hf_token or settings.hf_secret_arn))

    return HealthResponse(
        status="ok",
        version=settings.app_version,
        mode={
            "storage": settings.storage_backend,
            "queue": settings.queue_backend,
            "database": settings.db_backend,
        },
        dependencies={
            "c2patool_available": bool(c2pa_ver),
            "c2patool_version": c2pa_ver or "unavailable",
            "ai_model_configured": hf_configured,
            "ai_model_id": settings.hf_model_id if settings.hf_model_id else None,
        },
    )


@router.post(
    "/v1/uploads/presign",
    response_model=PresignUploadResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Uploads"],
)
def presign_upload(
    body: PresignUploadRequest,
    settings: Settings = Depends(get_settings),
    storage: StorageAdapter = Depends(get_storage),
) -> PresignUploadResponse:
    """Generate a short-lived presigned upload authorization with strict size and MIME constraints."""
    if body.file_size > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MiB.",
        )

    # Never use user-supplied filenames as object keys
    upload_id = uuid.uuid4().hex
    object_key = f"uploads/{upload_id}"
    expires_in = settings.presign_expiration_seconds

    presigned_post, expires_at = storage.create_presigned_post(
        upload_id=upload_id,
        object_key=object_key,
        mime_type=body.mime_type,
        max_bytes=settings.max_upload_bytes,
        expires_in=expires_in,
    )

    upload_token = sign_upload_token(
        {
            "upload_id": upload_id,
            "object_key": object_key,
            "mime_type": body.mime_type,
            "declared_size": body.file_size,
            "exp": int(time.time()) + expires_in + 60,
        },
        settings.require_upload_token_secret(),
    )

    return PresignUploadResponse(
        upload_id=upload_id,
        presigned_post=presigned_post,
        upload_token=upload_token,
        expires_at=expires_at,
        max_file_size_bytes=settings.max_upload_bytes,
    )


@router.post(
    "/v1/uploads/local/{upload_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    tags=["Uploads"],
    include_in_schema=False,
)
async def local_presigned_upload(
    upload_id: str,
    request: Request,
    settings: Settings = Depends(get_settings),
    storage: StorageAdapter = Depends(get_storage),
) -> Response:
    """Local-mode endpoint emulating S3 presigned POST multipart form upload with pre-parse size cap."""
    if not isinstance(storage, LocalStorageAdapter):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Local upload endpoint is disabled when using S3 storage.",
        )

    max_body_bytes = settings.max_upload_bytes + 65_536
    content_length_hdr = request.headers.get("content-length")
    if content_length_hdr is not None:
        try:
            declared_length = int(content_length_hdr)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Content-Length header.",
            ) from exc
        if declared_length > max_body_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MiB.",
            )

    buffered = bytearray()
    async for chunk in request.stream():
        buffered.extend(chunk)
        if len(buffered) > max_body_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MiB.",
            )

    async def _bounded_stream() -> AsyncIterator[bytes]:
        yield bytes(buffered)

    parser = MultiPartParser(request.headers, _bounded_stream())
    form = await parser.parse()
    try:
        x_ron_policy = form.get("x-ron-policy")
        upload_file = form.get("file")
        if not isinstance(x_ron_policy, str) or not isinstance(upload_file, StarletteUploadFile):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Missing required multipart upload fields.",
            )
        data = await upload_file.read(settings.max_upload_bytes + 1)
    finally:
        await form.close()

    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MiB.",
        )
    try:
        storage.save_local_upload(upload_id=upload_id, policy_token=x_ron_policy, data=data)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/v1/analyses",
    response_model=CreateAnalysisResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["Analyses"],
)
def create_analysis(
    body: CreateAnalysisRequest,
    settings: Settings = Depends(get_settings),
    storage: StorageAdapter = Depends(get_storage),
    repo: AnalysisRepository = Depends(get_repo),
    queue: QueueAdapter = Depends(get_queue),
) -> CreateAnalysisResponse:
    """Verify upload ownership and object existence, create analysis record, and enqueue worker job."""
    token_data = verify_upload_token(body.upload_token, settings.require_upload_token_secret())
    if not token_data or token_data.get("upload_id") != body.upload_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or expired upload authorization token.",
        )

    object_key = str(token_data["object_key"])
    meta = storage.head_object(object_key)
    if meta is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded file was not found in storage. Complete the upload before requesting analysis.",
        )

    if meta.size_bytes <= 0 or meta.size_bytes > settings.max_upload_bytes:
        storage.delete_object(object_key)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded object size is outside permitted bounds.",
        )

    # Quick binary signature pre-check before queuing (worker still performs full validation)
    raw_preview = storage.get_object_bytes(object_key)[:512]
    detected = detect_magic_format(raw_preview)
    if detected is None or detected[0] in {"SVG_REJECTED", "EXECUTABLE_REJECTED"}:
        storage.delete_object(object_key)
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Uploaded file failed binary format verification. Only JPEG, PNG, and WebP images are supported.",
        )

    analysis_id = uuid.uuid4().hex
    access_token = generate_secure_token(32)
    token_hash = hash_token(access_token)

    record = repo.create_analysis(
        analysis_id=analysis_id,
        upload_id=body.upload_id,
        object_key=object_key,
        token_hash=token_hash,
        ai_consent=body.ai_consent,
        ttl_hours=settings.report_ttl_hours,
    )

    queue.enqueue_analysis(
        analysis_id=analysis_id,
        object_key=object_key,
        ai_consent=body.ai_consent,
    )

    return CreateAnalysisResponse(
        analysis_id=analysis_id,
        access_token=access_token,
        status=AnalysisStatus(record["status"]),
        created_at=str(record["created_at"]),
    )


@router.get(
    "/v1/analyses/{analysis_id}",
    response_model=AnalysisRecordResponse,
    tags=["Analyses"],
)
def get_analysis(
    analysis_id: str,
    token: str = Depends(_extract_bearer_token),
    repo: AnalysisRepository = Depends(get_repo),
) -> AnalysisRecordResponse:
    """Return current analysis status, stage progress, and Trust Report when ready."""
    record = repo.get_analysis(analysis_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")

    if not verify_token_hash(token, str(record.get("token_hash", ""))):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid analysis access token.")

    report_obj = TrustReport.model_validate(record["report"]) if record.get("report") else None
    stages = [AnalysisStage.model_validate(s) for s in (record.get("stages") or [])]

    return AnalysisRecordResponse(
        analysis_id=record["analysis_id"],
        status=AnalysisStatus(record["status"]),
        created_at=record["created_at"],
        updated_at=record["updated_at"],
        ai_consent=bool(record["ai_consent"]),
        source_file_deleted=bool(record.get("source_file_deleted", False)),
        stages=stages,
        completed_modules=list(record.get("completed_modules") or []),
        report=report_obj,
        error=record.get("error"),
    )


@router.delete(
    "/v1/analyses/{analysis_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    tags=["Analyses"],
)
def delete_analysis(
    analysis_id: str,
    token: str = Depends(_extract_bearer_token),
    storage: StorageAdapter = Depends(get_storage),
    repo: AnalysisRepository = Depends(get_repo),
) -> Response:
    """Delete an analysis report and any retained source object associated with it."""
    record = repo.get_analysis(analysis_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")

    if not verify_token_hash(token, str(record.get("token_hash", ""))):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid analysis access token.")

    object_key = record.get("object_key")
    if isinstance(object_key, str) and object_key:
        storage.delete_object(object_key)
    repo.delete_analysis(analysis_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
