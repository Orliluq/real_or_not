from __future__ import annotations

import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app
from app.services.repository import LocalSQLiteAnalysisRepository
from app.services.storage import LocalStorageAdapter
from app.workers.analysis_worker import process_analysis_job

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    settings = Settings(
        storage_backend="local",
        queue_backend="local",
        db_backend="local",
        local_data_dir=str(tmp_path),
        local_public_api_url="http://testserver",
        upload_token_secret="test-secret-key-at-least-32-bytes-long",
        hf_token="",
    )
    monkeypatch.delenv("HF_TOKEN", raising=False)
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.state.storage = LocalStorageAdapter(settings)
    app.state.repository = LocalSQLiteAnalysisRepository(settings)
    client = TestClient(app)
    return client, settings, app


def test_health_endpoint(test_env) -> None:
    client, _, _ = test_env
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["dependencies"]["c2patool_available"] is True
    assert "0.29.1" in body["dependencies"]["c2patool_version"]


def test_end_to_end_upload_analysis_cleanup_and_delete(test_env) -> None:
    client, _, app = test_env
    raw = (FIXTURES / "C.jpg").read_bytes()

    # 1. Presign upload
    presign_resp = client.post(
        "/v1/uploads/presign",
        json={"filename": "C.jpg", "mime_type": "image/jpeg", "file_size": len(raw)},
    )
    assert presign_resp.status_code == 201
    presign = presign_resp.json()
    upload_id = presign["upload_id"]
    upload_token = presign["upload_token"]
    fields = presign["presigned_post"]["fields"]

    # 2. Multipart POST upload to presigned URL
    upload_path = presign["presigned_post"]["url"].replace("http://testserver", "")
    up_resp = client.post(
        upload_path,
        data=fields,
        files={"file": ("C.jpg", raw, "image/jpeg")},
    )
    assert up_resp.status_code == 204
    assert app.state.storage.head_object(fields["key"]) is not None

    # 3. Create analysis (without AI consent)
    create_resp = client.post(
        "/v1/analyses",
        json={"upload_id": upload_id, "upload_token": upload_token, "ai_consent": False},
    )
    assert create_resp.status_code == 202
    created = create_resp.json()
    analysis_id = created["analysis_id"]
    access_token = created["access_token"]

    # 4. Unauthorized & invalid token checks
    assert client.get(f"/v1/analyses/{analysis_id}").status_code == 401
    assert (
        client.get(
            f"/v1/analyses/{analysis_id}",
            headers={"Authorization": "Bearer wrong-token"},
        ).status_code
        == 403
    )

    # 5. Poll until local background worker completes
    final = None
    for _ in range(40):
        poll_resp = client.get(
            f"/v1/analyses/{analysis_id}",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        assert poll_resp.status_code == 200
        data = poll_resp.json()
        if data["status"] in {"COMPLETED", "PARTIALLY_COMPLETED", "FAILED"}:
            final = data
            break
        time.sleep(0.15)

    assert final is not None
    assert final["status"] == "COMPLETED"
    assert final["source_file_deleted"] is True
    # Verify source image was deleted from storage!
    assert app.state.storage.head_object(fields["key"]) is None

    report = final["report"]
    assert report["provenance_report"]["status"] == "UNTRUSTED SIGNER"
    assert report["ai_analysis"]["status"] == "AI_DETECTION_SKIPPED_BY_USER"
    assert len(report["integrity_report"]["sha256_hex"]) == 64

    # 6. Delete report
    del_resp = client.delete(
        f"/v1/analyses/{analysis_id}",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert del_resp.status_code == 204
    assert (
        client.get(
            f"/v1/analyses/{analysis_id}",
            headers={"Authorization": f"Bearer {access_token}"},
        ).status_code
        == 404
    )


@pytest.mark.asyncio
async def test_duplicate_sqs_job_idempotency(tmp_path: Path) -> None:
    settings = Settings(
        storage_backend="local",
        queue_backend="local",
        db_backend="local",
        local_data_dir=str(tmp_path),
        hf_token="",
    )
    storage = LocalStorageAdapter(settings)
    repo = LocalSQLiteAnalysisRepository(settings)

    raw = (FIXTURES / "earth_apollo17.jpg").read_bytes()
    object_key = "uploads/dup-test-id"
    storage._safe_path(object_key).parent.mkdir(parents=True, exist_ok=True)
    storage._safe_path(object_key).write_bytes(raw)

    repo.create_analysis(
        analysis_id="analysis-dup-1",
        upload_id="dup-test-id",
        object_key=object_key,
        token_hash="abc",
        ai_consent=False,
        ttl_hours=24,
    )

    first = await process_analysis_job(
        "analysis-dup-1", object_key, False, settings=settings, storage=storage, repo=repo
    )
    second = await process_analysis_job(
        "analysis-dup-1", object_key, False, settings=settings, storage=storage, repo=repo
    )
    assert first is True
    assert second is False
    assert storage.head_object(object_key) is None
