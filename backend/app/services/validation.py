from __future__ import annotations

import io

from PIL import Image, ImageFile, UnidentifiedImageError

from app.schemas.analysis import ALLOWED_FORMATS, FileValidationResult

# Never allow silently truncated/malformed images
ImageFile.LOAD_TRUNCATED_IMAGES = False


class FileValidationError(ValueError):
    """Raised when an uploaded binary fails format, size, or safety validation."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def detect_magic_format(data: bytes) -> tuple[str, str] | None:
    """Detect actual image format from binary magic bytes (never extension or browser MIME)."""
    if len(data) < 12:
        return None
    # Reject SVG / XML / HTML explicitly even if disguised
    head_stripped = data[:512].lstrip()
    lower_head = head_stripped.lower()
    if (
        lower_head.startswith(b"<svg")
        or lower_head.startswith(b"<?xml")
        or lower_head.startswith(b"<!doctype html")
        or lower_head.startswith(b"<html")
        or b"<svg" in lower_head[:256]
    ):
        return ("SVG_REJECTED", "image/svg+xml")

    # Reject ELF / PE / Mach-O / script executables
    if (
        data.startswith(b"\x7fELF")
        or data.startswith(b"MZ")
        or data.startswith(b"#!")
        or data[:4] in {b"\xfe\xed\xfa\xce", b"\xfe\xed\xfa\xcf", b"\xce\xfa\xed\xfe", b"\xcf\xfa\xed\xfe"}
    ):
        return ("EXECUTABLE_REJECTED", "application/octet-stream")

    # JPEG: FF D8 FF
    if data[:3] == b"\xff\xd8\xff":
        return ("JPEG", "image/jpeg")

    # PNG: 89 50 4E 47 0D 0A 1A 0A
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ("PNG", "image/png")

    # WebP: RIFF....WEBP
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ("WEBP", "image/webp")

    return None


def validate_image_bytes(
    data: bytes,
    max_bytes: int = 10 * 1024 * 1024,
    max_pixels: int = 40_000_000,
    max_dimension: int = 16_000,
) -> FileValidationResult:
    """Strictly validate binary signature, size, dimensions, and decompression safety."""
    file_size = len(data)
    if file_size == 0:
        raise FileValidationError("EMPTY_FILE", "Uploaded file is empty.")

    if file_size > max_bytes:
        raise FileValidationError(
            "FILE_TOO_LARGE",
            f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MiB.",
        )

    detected = detect_magic_format(data)
    if detected is None:
        raise FileValidationError(
            "UNSUPPORTED_FORMAT",
            "Unsupported binary format. Only JPEG, PNG, and WebP static images are accepted.",
        )

    fmt, mime = detected
    if fmt == "SVG_REJECTED":
        raise FileValidationError(
            "SVG_NOT_ALLOWED",
            "SVG files are not permitted for security reasons. Upload JPEG, PNG, or WebP.",
        )
    if fmt == "EXECUTABLE_REJECTED":
        raise FileValidationError(
            "EXECUTABLE_REJECTED",
            "Executable or script files are rejected.",
        )

    # Set Pillow decompression-bomb limit strictly before opening
    previous_max = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with Image.open(io.BytesIO(data)) as img:
            pil_format = (img.format or "").upper()
            if pil_format not in ALLOWED_FORMATS or pil_format != fmt:
                raise FileValidationError(
                    "FORMAT_MISMATCH",
                    f"Binary header ({fmt}) does not match decoded image format ({pil_format or 'unknown'}).",
                )

            if getattr(img, "is_animated", False) or getattr(img, "n_frames", 1) > 1:
                raise FileValidationError(
                    "ANIMATED_IMAGE_NOT_SUPPORTED",
                    "Animated images (APNG or animated WebP) are not supported. Upload a static JPEG, PNG, or WebP image.",
                )

            width, height = img.size
            if width <= 0 or height <= 0:
                raise FileValidationError("INVALID_DIMENSIONS", "Image has invalid dimensions.")

            pixel_count = width * height
            if pixel_count > max_pixels:
                raise FileValidationError(
                    "PIXEL_LIMIT_EXCEEDED",
                    f"Image pixel count ({pixel_count:,}) exceeds the safety limit ({max_pixels:,}).",
                )
            if width > max_dimension or height > max_dimension:
                raise FileValidationError(
                    "DIMENSION_LIMIT_EXCEEDED",
                    f"Image dimension ({width}x{height}) exceeds maximum allowed ({max_dimension}px).",
                )

            # Guard against extreme compression-ratio decompression bombs
            # (e.g., tiny compressed file expanding to huge raw pixel buffer)
            raw_uncompressed_estimate = pixel_count * max(len(img.getbands()), 1)
            if file_size < 100_000 and raw_uncompressed_estimate > 100_000_000:
                raise FileValidationError(
                    "DECOMPRESSION_BOMB_SUSPECTED",
                    "Image has a potentially dangerous decompression ratio and was rejected.",
                )

            color_mode = img.mode
            # Verify structural integrity of image stream
            img.verify()

        # Re-open and decode pixel data to catch truncated or corrupted streams
        with Image.open(io.BytesIO(data)) as img_decode:
            img_decode.load()

    except Image.DecompressionBombError as exc:
        raise FileValidationError(
            "DECOMPRESSION_BOMB",
            "Image rejected by decompression-bomb protection (pixel limit exceeded).",
        ) from exc
    except FileValidationError:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise FileValidationError(
            "CORRUPTED_IMAGE",
            "The uploaded image appears corrupted or malformed and could not be decoded.",
        ) from exc
    finally:
        Image.MAX_IMAGE_PIXELS = previous_max

    return FileValidationResult(
        valid=True,
        detected_format=fmt,
        detected_mime_type=mime,
        file_size_bytes=file_size,
        width=width,
        height=height,
        color_mode=color_mode,
        pixel_count=pixel_count,
    )
