from __future__ import annotations

import os
from typing import Any

import httpx

from app.core.config import Settings
from app.core.logging import get_logger
from app.schemas.analysis import AIDetectionResult, AIDetectionStatus, AIRawLabelScore

logger = get_logger(__name__)

MODEL_LIMITATIONS = [
    "This model outputs a relative classification score on its training distribution, not a universal probability that an image is real or AI-generated.",
    "Compression, cropping, resizing, screenshots, heavy post-processing, or newer generative architectures can cause false positives and false negatives.",
    "Independent users have reported occasional overfitting on out-of-distribution photography; always corroborate with provenance and metadata signals.",
    "AI detection is experimental and should never be used as sole evidence of authenticity or fabrication.",
]

SYNTHETIC_LABEL_TOKENS = {"ai", "fake", "deepfake", "artificial", "synthetic", "generated", "sdxl"}
HUMAN_LABEL_TOKENS = {"hum", "human", "real", "authentic", "natural", "original"}


def _resolve_hf_token(settings: Settings) -> str:
    """Resolve HF_TOKEN from settings/env, or AWS Secrets Manager when configured."""
    if settings.hf_token:
        return settings.hf_token
    env_tok = os.environ.get("HF_TOKEN", "")
    if env_tok:
        return env_tok
    if settings.hf_secret_arn:
        try:
            import boto3

            client = boto3.client("secretsmanager", region_name=settings.aws_region)
            resp = client.get_secret_value(SecretId=settings.hf_secret_arn)
            secret_str = resp.get("SecretString", "")
            if secret_str.startswith("{"):
                import json

                parsed = json.loads(secret_str)
                return str(parsed.get("HF_TOKEN") or parsed.get("hf_token") or "")
            return secret_str
        except Exception as exc:
            logger.error(
                "Failed to fetch HF_TOKEN from AWS Secrets Manager",
                extra={"extra_fields": {"error": str(exc)}},
            )
    return ""


def _interpret_signal(predicted_label: str, raw_score: float) -> str:
    """Translate raw classifier label/score into non-misleading forensic wording."""
    if raw_score < 0.60:
        return "Inconclusive model result."

    low = predicted_label.strip().lower()
    if any(tok == low or tok in low.split("_") or tok in low.split("-") for tok in SYNTHETIC_LABEL_TOKENS):
        return "Model signal consistent with AI-generated imagery."
    if any(tok == low or tok in low.split("_") or tok in low.split("-") for tok in HUMAN_LABEL_TOKENS):
        return "Model signal consistent with non-synthetic imagery."
    return "Inconclusive model result."


def _parse_hf_response(payload: Any) -> list[AIRawLabelScore]:
    if not isinstance(payload, list):
        return []
    items: list[AIRawLabelScore] = []
    for entry in payload:
        if isinstance(entry, dict) and "label" in entry and "score" in entry:
            try:
                items.append(
                    AIRawLabelScore(label=str(entry["label"]), score=round(float(entry["score"]), 6))
                )
            except (TypeError, ValueError):
                continue
    items.sort(key=lambda x: x.score, reverse=True)
    return items


async def run_ai_detection(
    data: bytes,
    mime_type: str,
    user_consented: bool,
    settings: Settings,
    http_client: httpx.AsyncClient | None = None,
) -> AIDetectionResult:
    """Run real Hugging Face Inference Providers image classification when explicitly authorized."""
    if not user_consented:
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_SKIPPED_BY_USER,
            user_consented=False,
            model_id=settings.hf_model_id or None,
            model_version=settings.hf_model_version or None,
            inference_provider=settings.hf_inference_provider or None,
            signal_description="Detection skipped: external Hugging Face inference was not authorized by the user.",
            limitations=MODEL_LIMITATIONS,
        )

    token = _resolve_hf_token(settings)
    if not settings.hf_model_id or not token:
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_NOT_CONFIGURED,
            user_consented=True,
            model_id=settings.hf_model_id or None,
            model_version=settings.hf_model_version or None,
            inference_provider=settings.hf_inference_provider or None,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason="Hugging Face model or API token is not configured on this server.",
        )

    url = f"{settings.hf_api_base_url.rstrip('/')}/{settings.hf_model_id}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": mime_type,
        "Accept": "application/json",
    }

    owns_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=settings.hf_timeout_seconds)
    try:
        resp = await client.post(url, content=data, headers=headers)
    except httpx.TimeoutException:
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
            user_consented=True,
            model_id=settings.hf_model_id,
            model_version=settings.hf_model_version,
            inference_provider=settings.hf_inference_provider,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason="Hugging Face inference request timed out.",
        )
    except httpx.HTTPError as exc:
        logger.warning(
            "Hugging Face network error",
            extra={"extra_fields": {"error": type(exc).__name__}},
        )
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
            user_consented=True,
            model_id=settings.hf_model_id,
            model_version=settings.hf_model_version,
            inference_provider=settings.hf_inference_provider,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason="Network error communicating with Hugging Face Inference Providers.",
        )
    finally:
        if owns_client:
            await client.aclose()

    if resp.status_code != 200:
        reason_map = {
            401: "Hugging Face rejected the configured token (HTTP 401).",
            402: "Hugging Face Inference Providers credits or payment verification required (HTTP 402).",
            403: "Hugging Face token lacks Inference Providers permission (HTTP 403).",
            429: "Hugging Face inference rate limit exceeded (HTTP 429). Please retry shortly.",
            503: "Hugging Face model is warming up or temporarily unavailable (HTTP 503).",
        }
        reason = reason_map.get(
            resp.status_code,
            f"Hugging Face Inference Providers returned HTTP {resp.status_code}.",
        )
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
            user_consented=True,
            model_id=settings.hf_model_id,
            model_version=settings.hf_model_version,
            inference_provider=settings.hf_inference_provider,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason=reason,
        )

    try:
        payload = resp.json()
    except ValueError:
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
            user_consented=True,
            model_id=settings.hf_model_id,
            model_version=settings.hf_model_version,
            inference_provider=settings.hf_inference_provider,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason="Hugging Face returned an unreadable response.",
        )

    scores = _parse_hf_response(payload)
    if not scores:
        return AIDetectionResult(
            status=AIDetectionStatus.AI_DETECTION_UNAVAILABLE,
            user_consented=True,
            model_id=settings.hf_model_id,
            model_version=settings.hf_model_version,
            inference_provider=settings.hf_inference_provider,
            signal_description="Detection unavailable.",
            limitations=MODEL_LIMITATIONS,
            error_reason="Hugging Face returned an empty classification list.",
        )

    top = scores[0]
    signal = _interpret_signal(top.label, top.score)

    return AIDetectionResult(
        status=AIDetectionStatus.COMPLETED,
        user_consented=True,
        model_id=settings.hf_model_id,
        model_version=settings.hf_model_version,
        inference_provider=settings.hf_inference_provider,
        predicted_class=top.label,
        raw_model_score=top.score,
        all_scores=scores,
        signal_description=signal,
        limitations=MODEL_LIMITATIONS,
    )
