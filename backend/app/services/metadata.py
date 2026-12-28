from __future__ import annotations

import io
import re
import xml.etree.ElementTree as ET
from typing import Any

from PIL import ExifTags, Image

from app.schemas.analysis import MetadataResult, PrivacyIndicators

# Sensitive EXIF / XMP fields that must never be exposed by default
SERIAL_KEY_PATTERNS = (
    "serial",
    "bodyserialnumber",
    "lensserialnumber",
    "cameraserialnumber",
    "internalserialnumber",
    "imageuniqueid",
)

GPS_KEY_PATTERNS = (
    "gps",
    "latitude",
    "longitude",
    "altitude",
)

TIMESTAMP_EXIF_KEYS = {
    "DateTime",
    "DateTimeOriginal",
    "DateTimeDigitized",
    "OffsetTime",
    "OffsetTimeOriginal",
}

STRIPPING_SOFTWARE_HINTS = (
    "exiftool",
    "imagemagick",
    "whatsapp",
    "facebook",
    "instagram",
    "twitter",
    "telegram",
    "mat2",
    "imageoptim",
)


def _sanitize_value(value: Any, max_len: int = 300) -> Any:
    if value is None:
        return None
    if isinstance(value, bytes):
        try:
            text = value.decode("utf-8", errors="replace").strip("\x00 ").strip()
            return text[:max_len] if text else f"<binary {len(value)} bytes>"
        except Exception:
            return f"<binary {len(value)} bytes>"
    if isinstance(value, (int, float, bool)):
        return value
    if isinstance(value, (list, tuple)):
        return [_sanitize_value(v, max_len=120) for v in value[:20]]
    text = str(value).strip("\x00 ").strip()
    return text[:max_len]


def _is_serial_key(key: str) -> bool:
    low = key.lower()
    return any(p in low for p in SERIAL_KEY_PATTERNS)


def _is_gps_key(key: str) -> bool:
    low = key.lower()
    return any(p in low for p in GPS_KEY_PATTERNS)


def _extract_xmp(raw_bytes: bytes) -> tuple[dict[str, Any], bool, bool, list[str]]:
    """Extract XMP metadata safely without exposing GPS coordinates or serial numbers."""
    xmp_data: dict[str, Any] = {}
    has_gps = False
    has_serial = False
    warnings: list[str] = []

    match = re.search(rb"<x:xmpmeta\b.*?</x:xmpmeta>", raw_bytes, flags=re.DOTALL)
    if not match:
        match = re.search(rb"<rdf:RDF\b.*?</rdf:RDF>", raw_bytes, flags=re.DOTALL)
    if not match:
        return xmp_data, has_gps, has_serial, warnings

    xml_bytes = match.group(0)
    # Reject DTD / entity expansion attempts (XXE / billion laughs protection)
    if b"<!DOCTYPE" in xml_bytes or b"<!ENTITY" in xml_bytes:
        warnings.append("XMP block contained XML DTD declarations and was skipped for safety.")
        return xmp_data, has_gps, has_serial, warnings

    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        warnings.append("Embedded XMP block is malformed and could not be fully parsed.")
        return xmp_data, has_gps, has_serial, warnings

    def clean_tag(tag: str) -> str:
        if "}" in tag:
            return tag.split("}", 1)[1]
        return tag

    for elem in root.iter():
        for attr_k, attr_v in elem.attrib.items():
            k = clean_tag(attr_k)
            if _is_gps_key(k):
                has_gps = True
                continue
            if _is_serial_key(k):
                has_serial = True
                continue
            if attr_v and len(xmp_data) < 60:
                xmp_data[k] = _sanitize_value(attr_v)

        text = (elem.text or "").strip()
        if text:
            k = clean_tag(elem.tag)
            if _is_gps_key(k):
                has_gps = True
                continue
            if _is_serial_key(k):
                has_serial = True
                continue
            if len(xmp_data) < 60:
                xmp_data[k] = _sanitize_value(text)

    return xmp_data, has_gps, has_serial, warnings


def _extract_iptc_basic(img: Image.Image) -> dict[str, Any]:
    """Extract basic IPTC/Photoshop APP13 text indicators if present."""
    iptc: dict[str, Any] = {}
    app13 = img.info.get("photoshop")
    if isinstance(app13, dict):
        iptc["photoshop_resource_blocks"] = len(app13)
    return iptc


def extract_metadata(data: bytes, detected_format: str, mime_type: str) -> MetadataResult:
    """Extract real image metadata while redacting GPS coordinates and device serial numbers."""
    warnings: list[str] = []
    exif_clean: dict[str, Any] = {}
    timestamps: dict[str, str] = {}
    has_gps = False
    has_serial = False
    camera_make: str | None = None
    camera_model: str | None = None
    software: str | None = None
    decoded_xmp_blobs: list[bytes] = []

    with Image.open(io.BytesIO(data)) as img:
        width, height = img.size
        color_mode = img.mode
        iptc = _extract_iptc_basic(img)

        # PNG / WebP textual chunks (route XMP chunks to _extract_xmp so compressed PNG XMP is
        # parsed & redacted without ever leaking raw XML into Container:* fields)
        for info_k, info_v in img.info.items():
            key_low = str(info_k).lower()
            if "xmp" in key_low:
                if isinstance(info_v, bytes):
                    decoded_xmp_blobs.append(info_v)
                elif isinstance(info_v, str):
                    decoded_xmp_blobs.append(info_v.encode("utf-8", errors="ignore"))
                continue
            if key_low in {"exif", "icc_profile", "photoshop"} or "exif" in key_low:
                continue
            if isinstance(info_v, (str, int, float)):
                if isinstance(info_v, str):
                    val_low = info_v.lower()
                    if "<x:xmpmeta" in val_low or "<rdf:rdf" in val_low:
                        decoded_xmp_blobs.append(info_v.encode("utf-8", errors="ignore"))
                        continue
                if _is_gps_key(info_k):
                    has_gps = True
                    continue
                if _is_serial_key(info_k):
                    has_serial = True
                    continue
                if key_low in {"software", "creator", "generator"} and not software:
                    software = str(_sanitize_value(info_v))
                if len(exif_clean) < 60:
                    exif_clean[f"Container:{info_k}"] = _sanitize_value(info_v)

        # EXIF extraction
        try:
            exif = img.getexif()
            if exif:
                for tag_id, raw_val in exif.items():
                    tag_name = str(ExifTags.TAGS.get(tag_id, f"Tag_{tag_id}"))
                    if tag_name == "GPSInfo" or _is_gps_key(tag_name):
                        if raw_val:
                            has_gps = True
                        continue
                    if _is_serial_key(tag_name):
                        if raw_val:
                            has_serial = True
                        continue

                    val = _sanitize_value(raw_val)
                    if val is None or val == "":
                        continue
                    if tag_name == "Make":
                        camera_make = str(val)
                    elif tag_name == "Model":
                        camera_model = str(val)
                    elif tag_name == "Software":
                        software = str(val)
                    elif tag_name in TIMESTAMP_EXIF_KEYS:
                        timestamps[tag_name] = str(val)

                    if len(exif_clean) < 80:
                        exif_clean[tag_name] = val

                # Sub-IFD (ExifIFD = 0x8769) for DateTimeOriginal, LensModel, SerialNumbers
                try:
                    sub_ifd = exif.get_ifd(0x8769)
                    for sub_id, sub_val in sub_ifd.items():
                        sub_name = str(ExifTags.TAGS.get(sub_id, f"ExifTag_{sub_id}"))
                        if _is_gps_key(sub_name):
                            if sub_val:
                                has_gps = True
                            continue
                        if _is_serial_key(sub_name):
                            if sub_val:
                                has_serial = True
                            continue
                        val = _sanitize_value(sub_val)
                        if val is None or val == "":
                            continue
                        if sub_name in TIMESTAMP_EXIF_KEYS:
                            timestamps[sub_name] = str(val)
                        if len(exif_clean) < 80:
                            exif_clean[sub_name] = val
                except Exception:
                    warnings.append("EXIF sub-IFD could not be parsed cleanly.")

                # Explicit GPS IFD check (0x8825)
                try:
                    gps_ifd = exif.get_ifd(0x8825)
                    if gps_ifd and len(gps_ifd) > 0:
                        has_gps = True
                except Exception:
                    pass
        except Exception:
            warnings.append("EXIF metadata block appears malformed or partially unreadable.")

    xmp_source = b"\n".join(decoded_xmp_blobs) if decoded_xmp_blobs else data
    xmp_data, xmp_gps, xmp_serial, xmp_warnings = _extract_xmp(xmp_source)
    if not xmp_data and not xmp_gps and not xmp_serial and not xmp_warnings and decoded_xmp_blobs:
        xmp_data, xmp_gps, xmp_serial, xmp_warnings = _extract_xmp(data)
    has_gps = has_gps or xmp_gps
    has_serial = has_serial or xmp_serial
    warnings.extend(xmp_warnings)

    if not software and isinstance(xmp_data.get("CreatorTool"), str):
        software = xmp_data["CreatorTool"]
    if "CreateDate" in xmp_data and "XMP:CreateDate" not in timestamps:
        timestamps["XMP:CreateDate"] = str(xmp_data["CreateDate"])
    if "ModifyDate" in xmp_data and "XMP:ModifyDate" not in timestamps:
        timestamps["XMP:ModifyDate"] = str(xmp_data["ModifyDate"])

    # Distinguish unavailable metadata vs likely stripped metadata
    has_exif = len(exif_clean) > 0
    has_xmp = len(xmp_data) > 0
    software_low = (software or "").lower()
    has_stripping_hint = any(hint in software_low for hint in STRIPPING_SOFTWARE_HINTS)

    if has_exif or has_xmp or camera_make or camera_model:
        if has_stripping_hint and not camera_make and not timestamps:
            metadata_status = "likely_stripped"
            status_explanation = (
                "Minimal metadata remains and software indicators suggest metadata may have been "
                "stripped or re-encoded."
            )
        elif len(exif_clean) + len(xmp_data) <= 2 and not camera_make and not timestamps:
            metadata_status = "minimal"
            status_explanation = (
                "Only minimal container or header metadata is present; camera and capture fields are absent."
            )
        else:
            metadata_status = "present"
            status_explanation = (
                "Embedded metadata fields were extracted from the binary file. "
                "Metadata timestamps and camera tags can be edited or forged and are not standalone proof of authenticity."
            )
    else:
        metadata_status = "unavailable"
        status_explanation = (
            "No EXIF, XMP, or IPTC metadata was found. Absence of metadata is common after web export, "
            "messaging apps, or screenshots and does not by itself prove deliberate stripping or manipulation."
        )

    available_evidence: list[str] = [
        f"Binary format verified as {detected_format} ({width}×{height} px, {color_mode})."
    ]
    if camera_make or camera_model:
        cam = " ".join(p for p in [camera_make, camera_model] if p)
        available_evidence.append(f"Camera metadata reported: {cam} (unverified self-reported tag).")
    if software:
        available_evidence.append(f"Software tag reported: {software}.")
    if timestamps:
        available_evidence.append(
            f"{len(timestamps)} timestamp field(s) found (timestamps are unverified and modifiable)."
        )
    if xmp_data:
        available_evidence.append(f"XMP metadata block present ({len(xmp_data)} fields extracted).")
    if has_gps:
        available_evidence.append("GPS location metadata is present in the file (coordinates redacted).")

    missing_information: list[str] = []
    if not camera_make and not camera_model:
        missing_information.append("Camera manufacturer and model are not present.")
    if not software:
        missing_information.append("Creating or editing software tag is not present.")
    if not timestamps:
        missing_information.append("Creation and modification timestamps are not present.")
    if not xmp_data:
        missing_information.append("No XMP metadata block found.")
    if not iptc:
        missing_information.append("No IPTC / Photoshop resource metadata found.")

    privacy = PrivacyIndicators(
        gps_metadata_present=has_gps,
        gps_coordinates_redacted=has_gps,
        device_serial_present=has_serial,
        device_serial_redacted=has_serial,
    )

    return MetadataResult(
        file_format=detected_format,
        mime_type=mime_type,
        file_size_bytes=len(data),
        width=width,
        height=height,
        color_mode=color_mode,
        camera_make=camera_make,
        camera_model=camera_model,
        software=software,
        timestamps=timestamps,
        exif=exif_clean,
        iptc=iptc,
        xmp=xmp_data,
        metadata_status=metadata_status,
        metadata_status_explanation=status_explanation,
        privacy_indicators=privacy,
        available_evidence=available_evidence,
        missing_information=missing_information,
        warnings=warnings,
    )
