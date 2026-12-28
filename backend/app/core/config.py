from __future__ import annotations

import os
import secrets
import shutil
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_REPO_ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_REPO_ROOT_ENV), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "REAL OR NOT? Digital Forensics API"
    app_version: str = "1.0.0"
    app_env: str = "development"
    log_level: str = "INFO"

    # Runtime backend selection: "local" for local dev/testing, "aws" for cloud
    storage_backend: Literal["local", "aws"] = "local"
    queue_backend: Literal["local", "aws"] = "local"
    db_backend: Literal["local", "aws"] = "local"
    local_data_dir: str = ".local_data"
    local_public_api_url: str = "http://localhost:8000"

    # CORS & Upload Limits
    cors_allow_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    max_upload_bytes: int = 10 * 1024 * 1024  # 10 MiB
    max_image_pixels: int = 40_000_000  # 40 MP decompression-bomb guard
    max_image_dimension: int = 16_000
    presign_expiration_seconds: int = 300
    upload_token_secret: str = ""
    report_ttl_hours: int = 24

    # C2PA Configuration (pinned c2patool v0.29.1, C2PA 2.x / 2.5 compatible)
    c2patool_path: str = "c2patool"
    c2patool_timeout_seconds: int = 20
    c2pa_trust_anchors_path: str = ""

    # Hugging Face Inference Providers
    hf_token: str = ""
    hf_model_id: str = "Ateeqq/ai-vs-human-image-detector"
    hf_model_version: str = "60e8240691"
    hf_inference_provider: str = "hf-inference"
    hf_api_base_url: str = "https://router.huggingface.co/hf-inference/models"
    hf_timeout_seconds: float = 25.0

    # AWS Configuration
    aws_region: str = "us-east-2"
    api_gateway_base_path: str = "/"
    s3_upload_bucket: str = ""
    sqs_analysis_queue_url: str = ""
    dynamodb_analysis_table: str = ""
    hf_secret_arn: str = ""

    @model_validator(mode="after")
    def _ensure_dev_upload_token_secret(self) -> "Settings":
        if not self.upload_token_secret and self.app_env == "development" and self.storage_backend == "local":
            self.upload_token_secret = secrets.token_urlsafe(32)
        return self

    def require_upload_token_secret(self) -> str:
        """Return the HMAC secret for API upload tokens, failing fast if misconfigured outside local dev."""
        is_production_like = self.app_env != "development" or self.storage_backend == "aws"
        if not self.upload_token_secret:
            raise ValueError(
                "UPLOAD_TOKEN_SECRET must be explicitly configured outside local development."
            )
        if is_production_like and len(self.upload_token_secret) < 32:
            raise ValueError("UPLOAD_TOKEN_SECRET must be at least 32 characters.")
        return self.upload_token_secret

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allow_origins.split(",") if o.strip()]

    def resolve_c2patool_path(self) -> str | None:
        if os.path.isabs(self.c2patool_path) and os.path.isfile(self.c2patool_path):
            return self.c2patool_path
        found = shutil.which(self.c2patool_path)
        if found:
            return found
        cargo_bin = Path.home() / ".cargo" / "bin" / "c2patool"
        if cargo_bin.is_file():
            return str(cargo_bin)
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
