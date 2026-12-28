from __future__ import annotations

import hashlib
import io
from pathlib import Path

import pytest
from PIL import Image

from app.services.integrity import compute_sha256
from app.services.validation import FileValidationError, validate_image_bytes

FIXTURES = Path(__file__).parent / "fixtures"


def _make_image_bytes(fmt: str = "PNG", size: tuple[int, int] = (32, 32)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(64, 207, 195))
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_sha256_known_vector() -> None:
    data = b"REAL OR NOT? digital forensics test vector"
    expected = hashlib.sha256(data).hexdigest()
    result = compute_sha256(data)
    assert result.algorithm == "SHA-256"
    assert result.sha256_hex == expected
    assert result.file_size_bytes == len(data)


def test_sha256_fixture_file() -> None:
    raw = (FIXTURES / "earth_apollo17.jpg").read_bytes()
    result = compute_sha256(raw)
    assert len(result.sha256_hex) == 64
    assert result.sha256_hex == hashlib.sha256(raw).hexdigest()


@pytest.mark.parametrize("fmt,expected_mime", [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")])
def test_valid_supported_formats(fmt: str, expected_mime: str) -> None:
    raw = _make_image_bytes(fmt=fmt)
    res = validate_image_bytes(raw)
    assert res.valid is True
    assert res.detected_format == fmt
    assert res.detected_mime_type == expected_mime
    assert res.width == 32
    assert res.height == 32


def test_reject_svg_disguised_as_image() -> None:
    svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(svg)
    assert exc.value.code == "SVG_NOT_ALLOWED"


def test_reject_executable_elf() -> None:
    elf = b"\x7fELF\x02\x01\x01\x00" + b"\x00" * 64
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(elf)
    assert exc.value.code == "EXECUTABLE_REJECTED"


def test_reject_unsupported_format_gif() -> None:
    raw = _make_image_bytes(fmt="GIF")
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(raw)
    assert exc.value.code == "UNSUPPORTED_FORMAT"


def test_reject_corrupted_truncated_jpeg() -> None:
    raw = _make_image_bytes(fmt="JPEG")
    truncated = raw[: len(raw) // 3]
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(truncated)
    assert exc.value.code == "CORRUPTED_IMAGE"


def test_reject_oversized_file() -> None:
    raw = _make_image_bytes(fmt="PNG")
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(raw, max_bytes=len(raw) - 1)
    assert exc.value.code == "FILE_TOO_LARGE"


def test_reject_decompression_bomb_pixel_limit() -> None:
    raw = _make_image_bytes(fmt="PNG", size=(200, 200))  # 40,000 pixels
    with pytest.raises(FileValidationError) as exc:
        validate_image_bytes(raw, max_pixels=10_000)
    assert exc.value.code in {"DECOMPRESSION_BOMB", "PIXEL_LIMIT_EXCEEDED"}
