from __future__ import annotations

import asyncio
import json
import threading
from abc import ABC, abstractmethod
from typing import Any, Callable

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class QueueAdapter(ABC):
    @abstractmethod
    def enqueue_analysis(self, analysis_id: str, object_key: str, ai_consent: bool) -> None:
        """Enqueue an asynchronous analysis job."""


class SQSQueueAdapter(QueueAdapter):
    """Amazon SQS producer for asynchronous analysis jobs."""

    def __init__(self, settings: Settings) -> None:
        import boto3

        self.settings = settings
        self.queue_url = settings.sqs_analysis_queue_url
        self.client: Any = boto3.client("sqs", region_name=settings.aws_region)

    def enqueue_analysis(self, analysis_id: str, object_key: str, ai_consent: bool) -> None:
        body = json.dumps(
            {
                "analysis_id": analysis_id,
                "object_key": object_key,
                "ai_consent": ai_consent,
            }
        )
        self.client.send_message(QueueUrl=self.queue_url, MessageBody=body)


class LocalAsyncQueueAdapter(QueueAdapter):
    """In-process background worker thread mimicking SQS async delivery for local dev."""

    def __init__(self, worker_fn: Callable[[str, str, bool], Any]) -> None:
        self._worker_fn = worker_fn

    def enqueue_analysis(self, analysis_id: str, object_key: str, ai_consent: bool) -> None:
        def _runner() -> None:
            try:
                asyncio.run(self._worker_fn(analysis_id, object_key, ai_consent))
            except Exception as exc:
                logger.error(
                    "Local async worker error",
                    extra={"extra_fields": {"analysis_id": analysis_id, "error": str(exc)}},
                )

        t = threading.Thread(target=_runner, daemon=True, name=f"worker-{analysis_id[:8]}")
        t.start()
