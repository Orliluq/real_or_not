from __future__ import annotations

import io
import time
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError
from PIL import Image, PngImagePlugin

from app.core.config import Settings
from app.services.metadata import extract_metadata
from app.services.repository import DynamoDBAnalysisRepository, LocalSQLiteAnalysisRepository
from app.services.validation import FileValidationError, validate_image_bytes


def test_animated_webp_rejected() -> None:
    frame1 = Image.new("RGB", (32, 32), color=(255, 0, 0))
    frame2 = Image.new("RGB", (32, 32), color=(0, 0, 255))
    buf = io.BytesIO()
    frame1.save(buf, format="WEBP", save_all=True, append_images=[frame2], duration=100, loop=0)
    with pytest.raises(FileValidationError) as exc_info:
        validate_image_bytes(buf.getvalue())
    assert exc_info.value.code == "ANIMATED_IMAGE_NOT_SUPPORTED"


def test_png_xmp_chunk_does_not_leak_gps_or_serial() -> None:
    img = Image.new("RGB", (16, 16), color=(10, 20, 30))
    pnginfo = PngImagePlugin.PngInfo()
    pnginfo.add_text(
        "XML:com.adobe.xmp",
        (
            '<x:xmpmeta xmlns:x="adobe:ns:meta/">'
            '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"'
            ' xmlns:xmp="http://ns.adobe.com/xap/1.0/"'
            ' xmlns:exif="http://ns.adobe.com/exif/1.0/"'
            ' xmlns:aux="http://ns.adobe.com/exif/1.0/aux/">'
            '<rdf:Description xmp:CreateDate="2026-12-01T10:00:00Z"'
            ' exif:GPSLatitude="37,46.49N" aux:SerialNumber="SECRET-SN-99999"/>'
            "</rdf:RDF></x:xmpmeta>"
        ),
        zip=True,
    )
    buf = io.BytesIO()
    img.save(buf, format="PNG", pnginfo=pnginfo)
    result = extract_metadata(buf.getvalue(), "PNG", "image/png")

    assert result.timestamps.get("XMP:CreateDate") == "2026-12-01T10:00:00Z"
    assert result.privacy_indicators.gps_metadata_present is True
    assert result.privacy_indicators.gps_coordinates_redacted is True
    assert result.privacy_indicators.device_serial_present is True
    assert result.privacy_indicators.device_serial_redacted is True
    serialized = result.model_dump_json()
    assert "37,46.49N" not in serialized
    assert "SECRET-SN-99999" not in serialized
    assert "Container:XML:com.adobe.xmp" not in result.exif


def test_settings_requires_explicit_upload_secret_outside_dev() -> None:
    dev_cfg = Settings(app_env="development", storage_backend="local", upload_token_secret="")
    assert len(dev_cfg.require_upload_token_secret()) >= 32
    assert dev_cfg.upload_token_secret != "dev-only-change-in-production-32bytes"

    # Worker in AWS does not set UPLOAD_TOKEN_SECRET, so constructing Settings must succeed,
    # while API token operations calling require_upload_token_secret() must fail fast.
    aws_worker_cfg = Settings(app_env="staging", storage_backend="aws", upload_token_secret="")
    with pytest.raises(ValueError, match="UPLOAD_TOKEN_SECRET"):
        aws_worker_cfg.require_upload_token_secret()

    aws_short_cfg = Settings(app_env="prod", storage_backend="aws", upload_token_secret="too-short")
    with pytest.raises(ValueError, match="at least 32"):
        aws_short_cfg.require_upload_token_secret()


def test_dynamodb_get_analysis_uses_consistent_read_and_enforces_ttl() -> None:
    repo = DynamoDBAnalysisRepository.__new__(DynamoDBAnalysisRepository)
    mock_table = MagicMock()
    repo.table = mock_table

    # Expired item must return None even before DynamoDB background TTL sweeps it
    mock_table.get_item.return_value = {
        "Item": {
            "analysis_id": "abc",
            "expires_at": int(time.time()) - 60,
            "report_json": None,
        }
    }
    assert repo.get_analysis("abc") is None
    mock_table.get_item.assert_called_once_with(Key={"analysis_id": "abc"}, ConsistentRead=True)


def test_dynamodb_complete_analysis_requires_existing_item() -> None:
    repo = DynamoDBAnalysisRepository.__new__(DynamoDBAnalysisRepository)
    mock_table = MagicMock()
    mock_table.update_item.side_effect = ClientError(
        {"Error": {"Code": "ConditionalCheckFailedException", "Message": "Deleted"}},
        "UpdateItem",
    )
    repo.table = mock_table

    # Should swallow ConditionalCheckFailedException and not recreate a deleted item
    repo.update_progress("deleted-id", [], [])
    _, kwargs = mock_table.update_item.call_args
    assert kwargs["ConditionExpression"] == "attribute_exists(analysis_id)"


def test_sqlite_reclaims_stale_processing_job(tmp_path: Any) -> None:
    cfg = Settings(
        local_data_dir=str(tmp_path),
        upload_token_secret="test-secret-key-at-least-32-bytes-long",
    )
    repo = LocalSQLiteAnalysisRepository(cfg)
    repo.create_analysis(
        analysis_id="job1",
        upload_id="u1",
        object_key="uploads/u1",
        token_hash="hash",
        ai_consent=False,
        ttl_hours=24,
    )
    assert repo.claim_for_processing("job1") is True
    # Immediate duplicate delivery is rejected
    assert repo.claim_for_processing("job1", stale_after_seconds=150) is False

    # Backdate updated_at to simulate Lambda timeout past lease window
    stale_ts = (datetime.now(timezone.utc) - timedelta(seconds=200)).isoformat()
    with repo._connect() as conn:
        conn.execute("UPDATE analyses SET updated_at = ? WHERE analysis_id = ?", (stale_ts, "job1"))

    assert repo.claim_for_processing("job1", stale_after_seconds=150) is True
