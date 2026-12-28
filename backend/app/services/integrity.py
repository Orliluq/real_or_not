from __future__ import annotations

import hashlib

from app.schemas.analysis import IntegrityResult


def compute_sha256(data: bytes) -> IntegrityResult:
    """Compute genuine SHA-256 hex digest over the original uploaded binary bytes."""
    digest = hashlib.sha256(data).hexdigest()
    return IntegrityResult(
        algorithm="SHA-256",
        sha256_hex=digest,
        file_size_bytes=len(data),
    )
