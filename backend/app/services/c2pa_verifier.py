from __future__ import annotations

import json
import os
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.core.logging import get_logger
from app.schemas.analysis import (
    C2PAAction,
    C2PAIngredient,
    C2PAResult,
    C2PASigningInfo,
    C2PAStatus,
)

logger = get_logger(__name__)

FORMAT_TO_EXT = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}

UNTRUSTED_CODES = {
    "signingCredential.untrusted",
    "cawg.x509.credential.untrusted",
    "timeStamp.untrusted",
}

INVALID_OR_TAMPERED_PREFIXES = (
    "assertion.dataHash.mismatch",
    "assertion.bmffHash.mismatch",
    "assertion.boxHash.mismatch",
    "assertion.hashedURI.mismatch",
    "claimSignature.mismatch",
    "claimSignature.expired",
    "claimSignature.outsideValidity",
    "signingCredential.revoked",
    "signingCredential.expired",
    "signingCredential.invalid",
    "manifest.inaccessible",
    "claim.missing",
    "claim.malformed",
    "jumbf.malformed",
)

INCOMPLETE_CODES = {
    "signingCredential.ocsp.skipped",
    "signingCredential.ocsp.inaccessible",
    "timeStamp.outsideValidity",
    "assertion.accessible",
}

CREATION_ACTION_NAMES = {
    "c2pa.created",
    "c2pa.acquired",
    "c2pa.opened",
    "c2pa.placed",
}

AI_DIGITAL_SOURCE_HINTS = (
    "trainedalgorithmicmedia",
    "trainedalgorithmicdata",
    "compositewithtrainedalgorithmicmedia",
    "algorithmicmedia",
    "compositeSynthetic",
)


def get_c2patool_version(binary_path: str | None) -> str | None:
    if not binary_path:
        return None
    try:
        proc = subprocess.run(
            [binary_path, "--version"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if proc.returncode == 0:
            return proc.stdout.strip() or proc.stderr.strip() or None
    except Exception:
        return None
    return None


def _build_trust_settings_file(anchors_path: str, tmp_dir: str) -> str | None:
    if not anchors_path or not os.path.isfile(anchors_path):
        return None
    pem_text = Path(anchors_path).read_text(encoding="utf-8", errors="replace")
    # Write a c2patool TOML settings file with user_anchors for trust verification
    settings_path = os.path.join(tmp_dir, "c2pa_trust.toml")
    escaped = pem_text.replace("\\", "\\\\").replace('"""', '\\"\\"\\"')
    toml_content = f'[trust]\nuser_anchors = """\n{escaped}\n"""\n[verify]\nverify_trust = true\n'
    Path(settings_path).write_text(toml_content, encoding="utf-8")
    return settings_path


def _extract_actions_and_ai(manifest: dict[str, Any]) -> tuple[
    list[C2PAAction],
    list[C2PAAction],
    list[dict[str, Any]],
    list[str],
]:
    creation_actions: list[C2PAAction] = []
    editing_actions: list[C2PAAction] = []
    ai_assertions: list[dict[str, Any]] = []
    provenance_refs: list[str] = []

    for assertion in manifest.get("assertions") or []:
        label = str(assertion.get("label") or "")
        data = assertion.get("data") or {}

        # Training / data mining / generative AI assertions
        low_label = label.lower()
        if any(
            k in low_label
            for k in (
                "training-mining",
                "ai_training",
                "ai_generative",
                "cawg.training-mining",
                "c2pa.ai",
            )
        ):
            ai_assertions.append({"label": label, "data": data})

        # CreativeWork / provenance references
        if "creativework" in low_label and isinstance(data, dict):
            authors = data.get("author") or []
            if isinstance(authors, list):
                for author in authors:
                    if isinstance(author, dict):
                        name = author.get("name") or author.get("@id")
                        if name:
                            provenance_refs.append(f"Author: {name}")

        # Actions (c2pa.actions / c2pa.actions.v2)
        if label.startswith("c2pa.actions") and isinstance(data, dict):
            for raw_act in data.get("actions") or []:
                if not isinstance(raw_act, dict):
                    continue
                act_name = str(raw_act.get("action") or "unknown")
                dst = raw_act.get("digitalSourceType") or raw_act.get("digital_source_type")
                sw = raw_act.get("softwareAgent") or raw_act.get("software_agent")
                if isinstance(sw, dict):
                    sw = sw.get("name")
                parsed = C2PAAction(
                    action=act_name,
                    when=raw_act.get("when"),
                    software_agent=str(sw) if sw else None,
                    digital_source_type=str(dst) if dst else None,
                    parameters=raw_act.get("parameters")
                    if isinstance(raw_act.get("parameters"), dict)
                    else None,
                )
                if dst and any(h in str(dst).lower() for h in AI_DIGITAL_SOURCE_HINTS):
                    ai_assertions.append(
                        {
                            "label": f"{label} ({act_name})",
                            "digitalSourceType": str(dst),
                        }
                    )
                if act_name in CREATION_ACTION_NAMES:
                    creation_actions.append(parsed)
                else:
                    editing_actions.append(parsed)

    return creation_actions, editing_actions, ai_assertions, provenance_refs


def _extract_ingredients(manifest: dict[str, Any]) -> list[C2PAIngredient]:
    ingredients: list[C2PAIngredient] = []
    for ing in manifest.get("ingredients") or []:
        if not isinstance(ing, dict):
            continue
        ingredients.append(
            C2PAIngredient(
                title=ing.get("title"),
                format=ing.get("format"),
                relationship=ing.get("relationship"),
                instance_id=ing.get("instance_id"),
            )
        )
    return ingredients


def _classify_validation(
    parsed_json: dict[str, Any],
) -> tuple[
    C2PAStatus,
    bool | None,
    bool | None,
    list[dict[str, str]],
    list[dict[str, str]],
    str,
]:
    validation_state = str(parsed_json.get("validation_state") or "")
    vr = parsed_json.get("validation_results") or {}
    active_vr = vr.get("activeManifest") or {}

    failures: list[dict[str, str]] = [
        {"code": str(item.get("code", "")), "explanation": str(item.get("explanation", ""))}
        for item in (active_vr.get("failure") or [])
        if isinstance(item, dict)
    ]
    informational: list[dict[str, str]] = [
        {"code": str(item.get("code", "")), "explanation": str(item.get("explanation", ""))}
        for item in (active_vr.get("informational") or [])
        if isinstance(item, dict)
    ]
    successes: list[dict[str, str]] = [
        {"code": str(item.get("code", "")), "explanation": str(item.get("explanation", ""))}
        for item in (active_vr.get("success") or [])
        if isinstance(item, dict)
    ]

    # Also check legacy validation_status array if present
    for item in parsed_json.get("validation_status") or []:
        if isinstance(item, dict) and item.get("code"):
            code = str(item["code"])
            if not any(f["code"] == code for f in failures):
                failures.append({"code": code, "explanation": str(item.get("explanation", ""))})

    failure_codes = [f["code"] for f in failures]
    success_codes = {s["code"] for s in successes}

    sig_validated = "claimSignature.validated" in success_codes
    has_tamper_or_invalid = (
        validation_state == "Invalid"
        or any(
            code.startswith(INVALID_OR_TAMPERED_PREFIXES) or "mismatch" in code.lower()
            for code in failure_codes
        )
    )
    has_untrusted = any(
        code in UNTRUSTED_CODES or "untrusted" in code.lower() for code in failure_codes
    )
    other_failures = [
        code
        for code in failure_codes
        if code not in UNTRUSTED_CODES and "untrusted" not in code.lower()
    ]

    if has_tamper_or_invalid:
        return (
            C2PAStatus.INVALID_CREDENTIALS,
            False,
            False if has_untrusted else None,
            failures,
            informational,
            "C2PA manifest was found, but cryptographic signature or asset-hash verification failed. "
            "The file or its credentials may have been altered after signing.",
        )

    if has_untrusted and not other_failures:
        return (
            C2PAStatus.UNTRUSTED_SIGNER,
            sig_validated,
            False,
            failures,
            informational,
            "A C2PA manifest was found and its cryptographic integrity checks passed, "
            "but the signing certificate is not on a configured trusted signer list.",
        )

    if other_failures:
        return (
            C2PAStatus.CREDENTIALS_FOUND_VALIDATION_INCOMPLETE,
            sig_validated if sig_validated else None,
            False if has_untrusted else None,
            failures,
            informational,
            "A C2PA manifest was found, but some validation checks could not be completed.",
        )

    if validation_state == "Trusted" or (sig_validated and not failures):
        trust_valid = True if (validation_state == "Trusted" or not has_untrusted) else None
        return (
            C2PAStatus.VERIFIED_CREDENTIALS,
            True,
            trust_valid,
            failures,
            informational,
            "A C2PA manifest was found and its cryptographic signature, asset hash, and trust validation succeeded.",
        )

    return (
        C2PAStatus.CREDENTIALS_FOUND_VALIDATION_INCOMPLETE,
        sig_validated if sig_validated else None,
        None,
        failures,
        informational,
        "A C2PA manifest was found, but full signature and trust verification could not be established.",
    )


def verify_c2pa(
    data: bytes,
    detected_format: str,
    settings: Settings,
) -> C2PAResult:
    """Run pinned c2patool safely via subprocess (no shell=True) and parse real JSON output."""
    binary = settings.resolve_c2patool_path()
    if not binary:
        logger.warning("c2patool binary not found on system PATH.")
        return C2PAResult(
            status=C2PAStatus.UNSUPPORTED_OR_ERROR,
            manifest_present=False,
            explanation="c2patool binary is not installed or not reachable in this runtime environment.",
        )

    tool_version = get_c2patool_version(binary)
    ext = FORMAT_TO_EXT.get(detected_format.upper(), ".bin")

    with tempfile.TemporaryDirectory(prefix="ron_c2pa_") as tmp_dir:
        # Controlled, non-user-supplied filename inside isolated temp directory
        input_path = os.path.join(tmp_dir, f"asset{ext}")
        with open(input_path, "wb") as fh:
            fh.write(data)

        cmd = [binary]
        trust_settings = _build_trust_settings_file(settings.c2pa_trust_anchors_path, tmp_dir)
        if trust_settings:
            cmd.extend(["--settings", trust_settings])
        cmd.append(input_path)

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=settings.c2patool_timeout_seconds,
                shell=False,
                check=False,
            )
        except subprocess.TimeoutExpired:
            return C2PAResult(
                status=C2PAStatus.UNSUPPORTED_OR_ERROR,
                manifest_present=False,
                tool_version=tool_version,
                explanation="C2PA verification timed out before completing.",
            )
        except OSError as exc:
            logger.error("Failed to execute c2patool", extra={"extra_fields": {"error": str(exc)}})
            return C2PAResult(
                status=C2PAStatus.UNSUPPORTED_OR_ERROR,
                manifest_present=False,
                tool_version=tool_version,
                explanation="Failed to execute C2PA verification tool.",
            )

    stdout = (proc.stdout or "").strip()
    stderr = (proc.stderr or "").strip()

    # No C2PA manifest found
    if proc.returncode != 0:
        combined_low = f"{stdout}\n{stderr}".lower()
        if "no claim found" in combined_low or "no jumb" in combined_low or "no manifest" in combined_low:
            return C2PAResult(
                status=C2PAStatus.NO_CREDENTIALS_FOUND,
                manifest_present=False,
                tool_version=tool_version,
                explanation=(
                    "No C2PA Content Credentials manifest was found in this file. "
                    "Most cameras, websites, and messaging platforms do not attach C2PA credentials; "
                    "their absence does not indicate that an image is fake or AI-generated."
                ),
            )
        if "invalid" in combined_low or "corrupt" in combined_low or "tamper" in combined_low:
            return C2PAResult(
                status=C2PAStatus.INVALID_CREDENTIALS,
                manifest_present=True,
                signature_valid=False,
                tool_version=tool_version,
                validation_errors=[{"code": "c2patool.error", "explanation": stderr[:300] or "Invalid manifest"}],
                explanation="C2PA data appears malformed or tampered and could not be verified.",
            )
        return C2PAResult(
            status=C2PAStatus.UNSUPPORTED_OR_ERROR,
            manifest_present=False,
            tool_version=tool_version,
            validation_errors=[{"code": "c2patool.execution_error", "explanation": stderr[:300] or "Parser error"}],
            explanation="The file could not be reliably evaluated by c2patool.",
        )

    try:
        parsed = json.loads(stdout)
    except json.JSONDecodeError:
        return C2PAResult(
            status=C2PAStatus.UNSUPPORTED_OR_ERROR,
            manifest_present=False,
            tool_version=tool_version,
            explanation="c2patool returned non-JSON output that could not be parsed.",
        )

    active_id = parsed.get("active_manifest")
    manifests = parsed.get("manifests") or {}
    if not active_id or active_id not in manifests:
        return C2PAResult(
            status=C2PAStatus.NO_CREDENTIALS_FOUND,
            manifest_present=False,
            tool_version=tool_version,
            explanation="No active C2PA manifest was found in this file.",
        )

    active_manifest = manifests[active_id]
    sig_raw = active_manifest.get("signature_info") or {}
    signing_info = C2PASigningInfo(
        issuer=sig_raw.get("issuer"),
        common_name=sig_raw.get("common_name"),
        algorithm=sig_raw.get("alg"),
        time=sig_raw.get("time"),
    )

    creation_actions, editing_actions, ai_assertions, provenance_refs = _extract_actions_and_ai(
        active_manifest
    )
    ingredients = _extract_ingredients(active_manifest)
    status, sig_valid, trust_valid, val_errors, val_warnings, explanation = _classify_validation(
        parsed
    )

    raw_summary = {
        "active_manifest": active_id,
        "manifest_count": len(manifests),
        "validation_state": parsed.get("validation_state"),
        "claim_generator": active_manifest.get("claim_generator"),
        "claim_version": active_manifest.get("claim_version"),
        "assertion_labels": [
            a.get("label") for a in (active_manifest.get("assertions") or []) if isinstance(a, dict)
        ],
    }

    return C2PAResult(
        status=status,
        manifest_present=True,
        active_manifest=active_id,
        claim_generator=active_manifest.get("claim_generator"),
        claim_version=active_manifest.get("claim_version"),
        title=active_manifest.get("title"),
        signing_info=signing_info,
        signature_valid=sig_valid,
        trust_chain_valid=trust_valid,
        creation_actions=creation_actions,
        editing_actions=editing_actions,
        ingredients=ingredients,
        ai_assertions=ai_assertions,
        provenance_references=provenance_refs,
        validation_errors=val_errors,
        validation_warnings=val_warnings,
        tool_version=tool_version,
        explanation=explanation,
        raw_manifest_summary=raw_summary,
    )
