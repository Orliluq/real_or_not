from __future__ import annotations

import os
import time
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.core.security import sign_upload_token, verify_upload_token
from app.schemas.analysis import PresignedPostData


class StoredObjectMeta:
    def __init__(self, size_bytes: int, content_type: str | None = None) -> None:
        self.size_bytes = size_bytes
        self.content_type = content_type


class StorageAdapter(ABC):
    @abstractmethod
    def create_presigned_post(
        self,
        upload_id: str,
        object_key: str,
        mime_type: str,
        max_bytes: int,
        expires_in: int,
    ) -> tuple[PresignedPostData, str]:
        """Return (PresignedPostData, expires_at_iso)."""

    @abstractmethod
    def head_object(self, object_key: str) -> StoredObjectMeta | None:
        """Return object metadata if it exists, otherwise None."""

    @abstractmethod
    def get_object_bytes(self, object_key: str) -> bytes:
        """Read full binary content of the stored object."""

    @abstractmethod
    def delete_object(self, object_key: str) -> bool:
        """Delete object from storage. Returns True if deleted or already absent."""


class LocalStorageAdapter(StorageAdapter):
    """Local filesystem storage mirroring S3 presigned POST semantics for local dev & tests."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.base_dir = Path(settings.local_data_dir) / "uploads"
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _safe_path(self, object_key: str) -> Path:
        clean = object_key.replace("..", "").lstrip("/")
        target = (self.base_dir / clean).resolve()
        if not str(target).startswith(str(self.base_dir.resolve())):
            raise ValueError("Invalid object key path.")
        return target

    def create_presigned_post(
        self,
        upload_id: str,
        object_key: str,
        mime_type: str,
        max_bytes: int,
        expires_in: int,
    ) -> tuple[PresignedPostData, str]:
        exp_ts = int(time.time()) + expires_in
        expires_at = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
        policy_token = sign_upload_token(
            {
                "upload_id": upload_id,
                "key": object_key,
                "content_type": mime_type,
                "max_bytes": max_bytes,
                "exp": exp_ts,
            },
            self.settings.require_upload_token_secret(),
        )
        url = f"{self.settings.local_public_api_url.rstrip('/')}/v1/uploads/local/{upload_id}"
        fields = {
            "key": object_key,
            "Content-Type": mime_type,
            "x-ron-policy": policy_token,
        }
        return PresignedPostData(url=url, fields=fields), expires_at

    def save_local_upload(
        self, upload_id: str, policy_token: str, data: bytes
    ) -> str:
        payload = verify_upload_token(policy_token, self.settings.require_upload_token_secret())
        if not payload or payload.get("upload_id") != upload_id:
            raise PermissionError("Invalid or expired upload policy.")
        max_bytes = int(payload.get("max_bytes", self.settings.max_upload_bytes))
        if len(data) == 0 or len(data) > max_bytes:
            raise ValueError(f"Uploaded file size ({len(data)} bytes) violates allowed range.")
        object_key = str(payload["key"])
        target = self._safe_path(object_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return object_key

    def head_object(self, object_key: str) -> StoredObjectMeta | None:
        target = self._safe_path(object_key)
        if not target.is_file():
            return None
        return StoredObjectMeta(size_bytes=target.stat().st_size)

    def get_object_bytes(self, object_key: str) -> bytes:
        target = self._safe_path(object_key)
        if not target.is_file():
            raise FileNotFoundError(f"Object not found: {object_key}")
        return target.read_bytes()

    def delete_object(self, object_key: str) -> bool:
        target = self._safe_path(object_key)
        try:
            if target.is_file():
                os.remove(target)
            return True
        except OSError:
            return False


class S3StorageAdapter(StorageAdapter):
    """Amazon S3 storage with presigned POST, SSE-S3 encryption, and content-length-range."""

    def __init__(self, settings: Settings) -> None:
        import boto3
        from botocore.config import Config

        self.settings = settings
        self.bucket = settings.s3_upload_bucket
        self.client: Any = boto3.client(
            "s3",
            region_name=settings.aws_region,
            endpoint_url=f"https://s3.{settings.aws_region}.amazonaws.com",
            config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
        )

    def create_presigned_post(
        self,
        upload_id: str,
        object_key: str,
        mime_type: str,
        max_bytes: int,
        expires_in: int,
    ) -> tuple[PresignedPostData, str]:
        expires_at = (datetime.now(timezone.utc) + timedelta(seconds=expires_in)).isoformat()
        response = self.client.generate_presigned_post(
            Bucket=self.bucket,
            Key=object_key,
            Fields={
                "Content-Type": mime_type,
                "x-amz-server-side-encryption": "AES256",
            },
            Conditions=[
                {"Content-Type": mime_type},
                {"x-amz-server-side-encryption": "AES256"},
                ["content-length-range", 1, max_bytes],
            ],
            ExpiresIn=expires_in,
        )
        return PresignedPostData(url=response["url"], fields=response["fields"]), expires_at

    def head_object(self, object_key: str) -> StoredObjectMeta | None:
        from botocore.exceptions import ClientError

        try:
            resp = self.client.head_object(Bucket=self.bucket, Key=object_key)
            return StoredObjectMeta(
                size_bytes=int(resp.get("ContentLength", 0)),
                content_type=resp.get("ContentType"),
            )
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code in {"404", "NoSuchKey", "NotFound"}:
                return None
            raise

    def get_object_bytes(self, object_key: str) -> bytes:
        resp = self.client.get_object(Bucket=self.bucket, Key=object_key)
        return resp["Body"].read()

    def delete_object(self, object_key: str) -> bool:
        try:
            self.client.delete_object(Bucket=self.bucket, Key=object_key)
            return True
        except Exception:
            return False


def build_storage_adapter(settings: Settings) -> StorageAdapter:
    if settings.storage_backend == "aws":
        return S3StorageAdapter(settings)
    return LocalStorageAdapter(settings)
