from __future__ import annotations

import io
import json

from PIL import Image

from app.services.metadata import extract_metadata


def _make_jpeg_with_exif_and_privacy() -> bytes:
    img = Image.new("RGB", (64, 48), color=(15, 30, 54))
    exif = Image.Exif()
    exif[271] = "Fujifilm"  # Make
    exif[272] = "X-T5"  # Model
    exif[305] = "Capture One 23"  # Software
    exif[306] = "2026:11:10 14:22:01"  # DateTime
    exif[42033] = "SECRET-BODY-SERIAL-998877"  # BodySerialNumber (must be redacted!)
    exif[34853] = {1: "N", 3: "W"}  # GPSInfo IFD (must be flagged & coordinates redacted!)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    return buf.getvalue()


def test_metadata_extraction_and_privacy_redaction() -> None:
    raw = _make_jpeg_with_exif_and_privacy()
    meta = extract_metadata(raw, detected_format="JPEG", mime_type="image/jpeg")

    assert meta.file_format == "JPEG"
    assert meta.width == 64 and meta.height == 48
    assert meta.camera_make == "Fujifilm"
    assert meta.camera_model == "X-T5"
    assert meta.software == "Capture One 23"
    assert "DateTime" in meta.timestamps
    assert meta.metadata_status == "present"

    # Privacy checks: GPS flagged, coordinates & serial number NEVER exposed
    assert meta.privacy_indicators.gps_metadata_present is True
    assert meta.privacy_indicators.gps_coordinates_redacted is True
    assert meta.privacy_indicators.device_serial_present is True
    assert meta.privacy_indicators.device_serial_redacted is True

    serialized = json.dumps(meta.model_dump())
    assert "SECRET-BODY-SERIAL-998877" not in serialized


def test_missing_metadata() -> None:
    buf = io.BytesIO()
    Image.new("RGB", (24, 24), color=(245, 245, 220)).save(buf, format="PNG")
    meta = extract_metadata(buf.getvalue(), detected_format="PNG", mime_type="image/png")

    assert meta.metadata_status == "unavailable"
    assert meta.camera_make is None
    assert meta.privacy_indicators.gps_metadata_present is False
    assert len(meta.missing_information) >= 3


def test_corrupted_xmp_and_dtd_safety() -> None:
    buf = io.BytesIO()
    Image.new("RGB", (16, 16), color=(255, 128, 102)).save(buf, format="JPEG")
    malformed_xmp = b"<x:xmpmeta><rdf:RDF><broken></x:xmpmeta>"
    meta = extract_metadata(
        buf.getvalue() + malformed_xmp,
        detected_format="JPEG",
        mime_type="image/jpeg",
    )
    assert any("malformed" in w.lower() for w in meta.warnings)

    xxe_xmp = b"<x:xmpmeta><!DOCTYPE foo [<!ENTITY xxe SYSTEM 'file:///etc/passwd'>]></x:xmpmeta>"
    meta_xxe = extract_metadata(
        buf.getvalue() + xxe_xmp,
        detected_format="JPEG",
        mime_type="image/jpeg",
    )
    assert any("dtd" in w.lower() for w in meta_xxe.warnings)
