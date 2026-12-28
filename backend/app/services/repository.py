from __future__ import annotations

import json
import sqlite3
import time
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.schemas.analysis import AnalysisStage, AnalysisStatus, StageStatus, TrustReport


def default_stages(ai_consent: bool) -> list[dict[str, Any]]:
    return [
        AnalysisStage(key="uploading", label="Uploading image", status=StageStatus.COMPLETED).model_dump(),
        AnalysisStage(key="validating", label="Validating file", status=StageStatus.PENDING).model_dump(),
        AnalysisStage(key="extracting_metadata", label="Extracting metadata", status=StageStatus.PENDING).model_dump(),
        AnalysisStage(key="checking_c2pa", label="Checking Content Credentials", status=StageStatus.PENDING).model_dump(),
        AnalysisStage(key="calculating_sha256", label="Calculating SHA-256", status=StageStatus.PENDING).model_dump(),
        AnalysisStage(
            key="running_ai_detection",
            label="Running AI analysis" if ai_consent else "AI analysis (not authorized)",
            status=StageStatus.PENDING if ai_consent else StageStatus.SKIPPED,
        ).model_dump(),
        AnalysisStage(key="preparing_trust_report", label="Preparing Trust Report", status=StageStatus.PENDING).model_dump(),
    ]


class AnalysisRepository(ABC):
    @abstractmethod
    def create_analysis(
        self,
        analysis_id: str,
        upload_id: str,
        object_key: str,
        token_hash: str,
        ai_consent: bool,
        ttl_hours: int,
    ) -> dict[str, Any]:
        """Persist a new QUEUED analysis record."""

    @abstractmethod
    def get_analysis(self, analysis_id: str) -> dict[str, Any] | None:
        """Fetch an analysis record by ID."""

    @abstractmethod
    def claim_for_processing(self, analysis_id: str, stale_after_seconds: int = 150) -> bool:
        """Atomically claim a QUEUED (or stale timed-out PROCESSING) analysis. Returns False if active/done."""

    @abstractmethod
    def update_progress(
        self,
        analysis_id: str,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
    ) -> None:
        """Persist real-time stage progress updates."""

    @abstractmethod
    def complete_analysis(
        self,
        analysis_id: str,
        status: AnalysisStatus,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
        report: TrustReport,
        source_file_deleted: bool,
    ) -> None:
        """Persist final Trust Report and terminal status."""

    @abstractmethod
    def fail_analysis(
        self,
        analysis_id: str,
        error_message: str,
        stages: list[dict[str, Any]],
        source_file_deleted: bool = False,
    ) -> None:
        """Mark analysis as FAILED with a sanitized error."""

    @abstractmethod
    def delete_analysis(self, analysis_id: str) -> bool:
        """Delete an analysis record."""

    @abstractmethod
    def mark_source_deleted(self, analysis_id: str) -> None:
        """Record that the temporary source image has been removed from storage."""


class LocalSQLiteAnalysisRepository(AnalysisRepository):
    """SQLite persistence mirroring DynamoDB item layout, TTL, and conditional claim."""

    def __init__(self, settings: Settings) -> None:
        base = Path(settings.local_data_dir)
        base.mkdir(parents=True, exist_ok=True)
        self.db_path = str(base / "analyses.db")
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=15)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS analyses (
                    analysis_id TEXT PRIMARY KEY,
                    upload_id TEXT NOT NULL,
                    object_key TEXT NOT NULL,
                    token_hash TEXT NOT NULL,
                    status TEXT NOT NULL,
                    ai_consent INTEGER NOT NULL,
                    source_file_deleted INTEGER NOT NULL DEFAULT 0,
                    stages_json TEXT NOT NULL,
                    completed_modules_json TEXT NOT NULL,
                    report_json TEXT,
                    error TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                )
                """
            )

    def _row_to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "analysis_id": row["analysis_id"],
            "upload_id": row["upload_id"],
            "object_key": row["object_key"],
            "token_hash": row["token_hash"],
            "status": row["status"],
            "ai_consent": bool(row["ai_consent"]),
            "source_file_deleted": bool(row["source_file_deleted"]),
            "stages": json.loads(row["stages_json"]),
            "completed_modules": json.loads(row["completed_modules_json"]),
            "report": json.loads(row["report_json"]) if row["report_json"] else None,
            "error": row["error"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "expires_at": row["expires_at"],
        }

    def create_analysis(
        self,
        analysis_id: str,
        upload_id: str,
        object_key: str,
        token_hash: str,
        ai_consent: bool,
        ttl_hours: int,
    ) -> dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        expires_at = int(time.time()) + ttl_hours * 3600
        stages = default_stages(ai_consent)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO analyses (
                    analysis_id, upload_id, object_key, token_hash, status,
                    ai_consent, source_file_deleted, stages_json, completed_modules_json,
                    report_json, error, created_at, updated_at, expires_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, '[]', NULL, NULL, ?, ?, ?)
                """,
                (
                    analysis_id,
                    upload_id,
                    object_key,
                    token_hash,
                    AnalysisStatus.QUEUED.value,
                    1 if ai_consent else 0,
                    json.dumps(stages),
                    now_iso,
                    now_iso,
                    expires_at,
                ),
            )
        return self.get_analysis(analysis_id) or {}

    def get_analysis(self, analysis_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM analyses WHERE analysis_id = ?", (analysis_id,)
            ).fetchone()
            if not row:
                return None
            record = self._row_to_dict(row)
            if record["expires_at"] < int(time.time()):
                conn.execute("DELETE FROM analyses WHERE analysis_id = ?", (analysis_id,))
                return None
            return record

    def claim_for_processing(self, analysis_id: str, stale_after_seconds: int = 150) -> bool:
        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        stale_cutoff_iso = (now - timedelta(seconds=stale_after_seconds)).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE analyses
                SET status = ?, updated_at = ?
                WHERE analysis_id = ?
                  AND (status = ? OR (status = ? AND updated_at < ?))
                """,
                (
                    AnalysisStatus.PROCESSING.value,
                    now_iso,
                    analysis_id,
                    AnalysisStatus.QUEUED.value,
                    AnalysisStatus.PROCESSING.value,
                    stale_cutoff_iso,
                ),
            )
            return cur.rowcount == 1

    def update_progress(
        self,
        analysis_id: str,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
    ) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE analyses
                SET stages_json = ?, completed_modules_json = ?, updated_at = ?
                WHERE analysis_id = ?
                """,
                (json.dumps(stages), json.dumps(completed_modules), now_iso, analysis_id),
            )

    def complete_analysis(
        self,
        analysis_id: str,
        status: AnalysisStatus,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
        report: TrustReport,
        source_file_deleted: bool,
    ) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE analyses
                SET status = ?, stages_json = ?, completed_modules_json = ?,
                    report_json = ?, source_file_deleted = ?, updated_at = ?
                WHERE analysis_id = ?
                """,
                (
                    status.value,
                    json.dumps(stages),
                    json.dumps(completed_modules),
                    report.model_dump_json(),
                    1 if source_file_deleted else 0,
                    now_iso,
                    analysis_id,
                ),
            )

    def fail_analysis(
        self,
        analysis_id: str,
        error_message: str,
        stages: list[dict[str, Any]],
        source_file_deleted: bool = False,
    ) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE analyses
                SET status = ?, error = ?, stages_json = ?, source_file_deleted = ?, updated_at = ?
                WHERE analysis_id = ?
                """,
                (
                    AnalysisStatus.FAILED.value,
                    error_message,
                    json.dumps(stages),
                    1 if source_file_deleted else 0,
                    now_iso,
                    analysis_id,
                ),
            )

    def delete_analysis(self, analysis_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM analyses WHERE analysis_id = ?", (analysis_id,))
            return cur.rowcount > 0

    def mark_source_deleted(self, analysis_id: str) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                "UPDATE analyses SET source_file_deleted = 1, updated_at = ? WHERE analysis_id = ?",
                (now_iso, analysis_id),
            )


class DynamoDBAnalysisRepository(AnalysisRepository):
    """Amazon DynamoDB repository with TTL and conditional writes for SQS idempotency."""

    def __init__(self, settings: Settings) -> None:
        import boto3

        self.settings = settings
        self.resource: Any = boto3.resource("dynamodb", region_name=settings.aws_region)
        self.table: Any = self.resource.Table(settings.dynamodb_analysis_table)

    def create_analysis(
        self,
        analysis_id: str,
        upload_id: str,
        object_key: str,
        token_hash: str,
        ai_consent: bool,
        ttl_hours: int,
    ) -> dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        expires_at = int(time.time()) + ttl_hours * 3600
        item = {
            "analysis_id": analysis_id,
            "upload_id": upload_id,
            "object_key": object_key,
            "token_hash": token_hash,
            "status": AnalysisStatus.QUEUED.value,
            "ai_consent": ai_consent,
            "source_file_deleted": False,
            "stages": default_stages(ai_consent),
            "completed_modules": [],
            "report_json": None,
            "error": None,
            "created_at": now_iso,
            "updated_at": now_iso,
            "expires_at": expires_at,
        }
        self.table.put_item(Item=item)
        return self._normalize_item(item)

    def _normalize_item(self, item: dict[str, Any]) -> dict[str, Any]:
        out = dict(item)
        rj = out.pop("report_json", None)
        out["report"] = json.loads(rj) if isinstance(rj, str) else None
        return out

    def get_analysis(self, analysis_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(Key={"analysis_id": analysis_id}, ConsistentRead=True)
        item = resp.get("Item")
        if not item:
            return None
        expires_at = item.get("expires_at")
        if expires_at is not None and int(expires_at) < int(time.time()):
            return None
        return self._normalize_item(item)

    def claim_for_processing(self, analysis_id: str, stale_after_seconds: int = 150) -> bool:
        from botocore.exceptions import ClientError

        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        stale_cutoff_iso = (now - timedelta(seconds=stale_after_seconds)).isoformat()
        try:
            self.table.update_item(
                Key={"analysis_id": analysis_id},
                UpdateExpression="SET #st = :proc, updated_at = :now",
                ConditionExpression="#st = :queued OR (#st = :proc AND updated_at < :stale)",
                ExpressionAttributeNames={"#st": "status"},
                ExpressionAttributeValues={
                    ":proc": AnalysisStatus.PROCESSING.value,
                    ":queued": AnalysisStatus.QUEUED.value,
                    ":stale": stale_cutoff_iso,
                    ":now": now_iso,
                },
            )
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False
            raise

    def update_progress(
        self,
        analysis_id: str,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
    ) -> None:
        from botocore.exceptions import ClientError

        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            self.table.update_item(
                Key={"analysis_id": analysis_id},
                UpdateExpression="SET stages = :s, completed_modules = :m, updated_at = :now",
                ConditionExpression="attribute_exists(analysis_id)",
                ExpressionAttributeValues={
                    ":s": stages,
                    ":m": completed_modules,
                    ":now": now_iso,
                },
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") != "ConditionalCheckFailedException":
                raise

    def complete_analysis(
        self,
        analysis_id: str,
        status: AnalysisStatus,
        stages: list[dict[str, Any]],
        completed_modules: list[str],
        report: TrustReport,
        source_file_deleted: bool,
    ) -> None:
        from botocore.exceptions import ClientError

        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            self.table.update_item(
                Key={"analysis_id": analysis_id},
                UpdateExpression=(
                    "SET #st = :st, stages = :s, completed_modules = :m, "
                    "report_json = :r, source_file_deleted = :d, updated_at = :now"
                ),
                ConditionExpression="attribute_exists(analysis_id)",
                ExpressionAttributeNames={"#st": "status"},
                ExpressionAttributeValues={
                    ":st": status.value,
                    ":s": stages,
                    ":m": completed_modules,
                    ":r": report.model_dump_json(),
                    ":d": source_file_deleted,
                    ":now": now_iso,
                },
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") != "ConditionalCheckFailedException":
                raise

    def fail_analysis(
        self,
        analysis_id: str,
        error_message: str,
        stages: list[dict[str, Any]],
        source_file_deleted: bool = False,
    ) -> None:
        from botocore.exceptions import ClientError

        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            self.table.update_item(
                Key={"analysis_id": analysis_id},
                UpdateExpression=(
                    "SET #st = :st, #err = :err, stages = :s, "
                    "source_file_deleted = :d, updated_at = :now"
                ),
                ConditionExpression="attribute_exists(analysis_id)",
                ExpressionAttributeNames={"#st": "status", "#err": "error"},
                ExpressionAttributeValues={
                    ":st": AnalysisStatus.FAILED.value,
                    ":err": error_message,
                    ":s": stages,
                    ":d": source_file_deleted,
                    ":now": now_iso,
                },
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") != "ConditionalCheckFailedException":
                raise

    def delete_analysis(self, analysis_id: str) -> bool:
        self.table.delete_item(Key={"analysis_id": analysis_id})
        return True

    def mark_source_deleted(self, analysis_id: str) -> None:
        from botocore.exceptions import ClientError

        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            self.table.update_item(
                Key={"analysis_id": analysis_id},
                UpdateExpression="SET source_file_deleted = :d, updated_at = :now",
                ConditionExpression="attribute_exists(analysis_id)",
                ExpressionAttributeValues={":d": True, ":now": now_iso},
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") != "ConditionalCheckFailedException":
                raise


def build_repository(settings: Settings) -> AnalysisRepository:
    if settings.db_backend == "aws":
        return DynamoDBAnalysisRepository(settings)
    return LocalSQLiteAnalysisRepository(settings)
