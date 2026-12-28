"""Reproducible forensic benchmark harness for the Kaggle Real & Fake Images dataset.

Dataset: shivamardeshna/real-and-fake-images-dataset-for-image-forensics
Downloaded on demand via ``kagglehub`` so multi-gigabyte binaries are never committed to Git.

Usage (from ``backend/``):
    python scripts/eval_kaggle_forensics.py --limit-per-class 10
    python scripts/eval_kaggle_forensics.py --limit-per-class 25 --with-ai --output-json eval_report.json
"""

from __future__ import annotations

import argparse
import asyncio
import json
import random
import sys
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings, get_settings  # noqa: E402
from app.schemas.analysis import AIDetectionStatus  # noqa: E402
from app.services.ai_detector import run_ai_detection  # noqa: E402
from app.services.c2pa_verifier import verify_c2pa  # noqa: E402
from app.services.integrity import compute_sha256  # noqa: E402
from app.services.metadata import extract_metadata  # noqa: E402
from app.services.validation import FileValidationError, validate_image_bytes  # noqa: E402

DATASET_SLUG = "shivamardeshna/real-and-fake-images-dataset-for-image-forensics"
SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


@dataclass(slots=True)
class SampleResult:
    path: str
    ground_truth: str
    valid: bool
    validation_error: str | None = None
    width: int | None = None
    height: int | None = None
    file_size_bytes: int = 0
    sha256: str | None = None
    metadata_status: str | None = None
    redacted_categories: int = 0
    c2pa_status: str | None = None
    ai_status: str | None = None
    ai_predicted_class: str | None = None
    ai_raw_score: float | None = None
    ai_matched_ground_truth: bool | None = None


def download_kaggle_dataset(slug: str = DATASET_SLUG) -> Path:
    """Download (or return cached path for) the Kaggle forensics dataset via kagglehub."""
    try:
        import kagglehub  # type: ignore[import-untyped]
    except ImportError as exc:
        raise RuntimeError(
            "kagglehub is not installed. Install dev dependencies: pip install -r requirements-dev.txt"
        ) from exc

    return Path(kagglehub.dataset_download(slug))


def discover_labeled_images(
    dataset_root: Path,
    subset: str = "Data Set 1",
    split: str = "test",
) -> dict[str, list[Path]]:
    """Discover ``real`` and ``fake`` image files under ``dataset_root``."""
    resolved_root = dataset_root.resolve()
    buckets: dict[str, list[Path]] = {"real": [], "fake": []}
    if not resolved_root.exists():
        raise FileNotFoundError(f"Dataset root does not exist: {dataset_root}")

    candidate_splits: list[Path] = []
    if subset.lower() == "all":
        for p in sorted(resolved_root.rglob(split)):
            if p.is_dir() and (p / "real").is_dir() and (p / "fake").is_dir():
                candidate_splits.append(p)
    else:
        for p in sorted(resolved_root.rglob(split)):
            if (
                p.is_dir()
                and subset in p.parts
                and (p / "real").is_dir()
                and (p / "fake").is_dir()
            ):
                candidate_splits.append(p)

    # Fallback: allow pointing directly at a flat directory containing real/ and fake/,
    # respecting manifest.json split metadata if present so splits are never mislabeled.
    if (
        not candidate_splits
        and (resolved_root / "real").is_dir()
        and (resolved_root / "fake").is_dir()
    ):
        manifest_path = resolved_root / "manifest.json"
        manifest_split: str | None = None
        if manifest_path.is_file():
            try:
                manifest_data = json.loads(manifest_path.read_text(encoding="utf-8"))
                if isinstance(manifest_data, dict) and isinstance(manifest_data.get("split"), str):
                    manifest_split = manifest_data["split"]
            except (OSError, json.JSONDecodeError):
                manifest_split = None
        if manifest_split is None or manifest_split == split:
            candidate_splits.append(resolved_root)

    for split_dir in candidate_splits:
        for label in ("real", "fake"):
            class_dir = split_dir / label
            for img_path in sorted(class_dir.iterdir()):
                if img_path.is_file() and img_path.suffix.lower() in SUPPORTED_EXTS:
                    buckets[label].append(img_path)

    return buckets


def sample_stratified(
    buckets: dict[str, list[Path]],
    limit_per_class: int | None,
    seed: int = 42,
) -> list[tuple[str, Path]]:
    """Return a deterministic stratified sample of (ground_truth, path) pairs.

    A ``limit_per_class`` of ``0`` returns an empty list (never silently selects all files).
    Pass ``None`` to explicitly select all available images per class.
    """
    if limit_per_class is not None and limit_per_class < 0:
        raise ValueError("limit_per_class must be >= 0 or None")

    rng = random.Random(seed)
    sampled: list[tuple[str, Path]] = []
    for label in ("real", "fake"):
        files = list(buckets.get(label, []))
        rng.shuffle(files)
        chosen = files if limit_per_class is None else files[:limit_per_class]
        sampled.extend((label, p) for p in chosen)
    return sampled


def _ai_matches_ground_truth(ground_truth: str, predicted_class: str | None) -> bool | None:
    if not predicted_class:
        return None
    normalized = predicted_class.strip().lower()
    is_synthetic_pred = normalized in {"ai", "fake", "artificial", "synthetic", "deepfake"}
    is_real_pred = normalized in {"hum", "human", "real", "authentic"}
    if not (is_synthetic_pred or is_real_pred):
        return None
    return is_synthetic_pred if ground_truth == "fake" else is_real_pred


async def evaluate_samples(
    samples: list[tuple[str, Path]],
    *,
    with_ai: bool = False,
    settings: Settings | None = None,
) -> dict[str, Any]:
    """Run REAL OR NOT?'s forensic pipeline across the given labeled samples."""
    cfg = settings or get_settings()
    results: list[SampleResult] = []
    sha256_seen: Counter[str] = Counter()

    for ground_truth, img_path in samples:
        raw_bytes = img_path.read_bytes()
        try:
            validation = validate_image_bytes(
                raw_bytes,
                max_bytes=cfg.max_upload_bytes,
                max_pixels=cfg.max_image_pixels,
                max_dimension=cfg.max_image_dimension,
            )
        except FileValidationError as exc:
            results.append(
                SampleResult(
                    path=str(img_path),
                    ground_truth=ground_truth,
                    valid=False,
                    validation_error=str(exc),
                    file_size_bytes=len(raw_bytes),
                )
            )
            continue

        integrity = compute_sha256(raw_bytes)
        sha256_seen[integrity.sha256_hex] += 1

        metadata = extract_metadata(
            raw_bytes,
            detected_format=validation.detected_format,
            mime_type=validation.detected_mime_type,
        )
        c2pa = verify_c2pa(raw_bytes, validation.detected_format, cfg)
        ai_report = await run_ai_detection(
            data=raw_bytes,
            mime_type=validation.detected_mime_type,
            user_consented=with_ai,
            settings=cfg,
        )

        matched = (
            _ai_matches_ground_truth(ground_truth, ai_report.predicted_class)
            if ai_report.status == AIDetectionStatus.COMPLETED
            else None
        )

        results.append(
            SampleResult(
                path=str(img_path),
                ground_truth=ground_truth,
                valid=True,
                width=validation.width,
                height=validation.height,
                file_size_bytes=len(raw_bytes),
                sha256=integrity.sha256_hex,
                metadata_status=str(metadata.metadata_status),
                redacted_categories=int(metadata.privacy_indicators.gps_coordinates_redacted)
                + int(metadata.privacy_indicators.device_serial_redacted),
                c2pa_status=c2pa.status.value,
                ai_status=ai_report.status.value,
                ai_predicted_class=ai_report.predicted_class,
                ai_raw_score=ai_report.raw_model_score,
                ai_matched_ground_truth=matched,
            )
        )

    valid_results = [r for r in results if r.valid]
    ai_evaluated = [r for r in valid_results if r.ai_matched_ground_truth is not None]
    ai_correct = sum(1 for r in ai_evaluated if r.ai_matched_ground_truth)

    summary: dict[str, Any] = {
        "dataset": DATASET_SLUG,
        "total_samples": len(results),
        "valid_samples": len(valid_results),
        "invalid_samples": len(results) - len(valid_results),
        "unique_sha256": len(sha256_seen),
        "duplicate_binaries": sum(c - 1 for c in sha256_seen.values() if c > 1),
        "metadata_status_counts": dict(Counter(r.metadata_status for r in valid_results)),
        "c2pa_status_counts": dict(Counter(r.c2pa_status for r in valid_results)),
        "ai_status_counts": dict(Counter(r.ai_status for r in valid_results)),
        "ai_benchmark": {
            "enabled": with_ai,
            "evaluated": len(ai_evaluated),
            "correct": ai_correct,
            "accuracy": round(ai_correct / len(ai_evaluated), 4) if ai_evaluated else None,
            "by_class": {
                label: {
                    "evaluated": sum(1 for r in ai_evaluated if r.ground_truth == label),
                    "correct": sum(
                        1
                        for r in ai_evaluated
                        if r.ground_truth == label and r.ai_matched_ground_truth
                    ),
                }
                for label in ("real", "fake")
            },
        },
        "samples": [asdict(r) for r in results],
    }
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run REAL OR NOT? forensic pipeline on the Kaggle Real & Fake Images dataset."
    )
    parser.add_argument(
        "--dataset-dir",
        type=Path,
        default=None,
        help="Optional local path to an already-downloaded dataset directory (skips kagglehub).",
    )
    parser.add_argument(
        "--subset",
        default="Data Set 1",
        help='Subset folder name (e.g. "Data Set 1" or "all"). Default: "Data Set 1".',
    )
    parser.add_argument(
        "--split",
        default="test",
        choices=("train", "validation", "test"),
        help='Dataset split to sample from. Default: "test".',
    )
    parser.add_argument(
        "--limit-per-class",
        type=int,
        default=10,
        help="Number of real and fake images to sample per class. Default: 10.",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducible sampling.")
    parser.add_argument(
        "--with-ai",
        action="store_true",
        help="Opt-in: send sampled images to Hugging Face Inference Providers for AI detection.",
    )
    parser.add_argument(
        "--output-json",
        type=Path,
        default=None,
        help="Optional path to save full JSON evaluation report.",
    )
    args = parser.parse_args()

    dataset_root = args.dataset_dir or download_kaggle_dataset()
    buckets = discover_labeled_images(dataset_root, subset=args.subset, split=args.split)
    samples = sample_stratified(buckets, limit_per_class=args.limit_per_class, seed=args.seed)

    if not samples:
        print(f"No supported images found under {dataset_root} (subset={args.subset}, split={args.split}).")
        return 1

    report = asyncio.run(evaluate_samples(samples, with_ai=args.with_ai))

    print(f"Dataset root : {dataset_root}")
    print(f"Subset/Split : {args.subset} / {args.split}")
    print(f"Samples      : {report['valid_samples']}/{report['total_samples']} valid")
    print(f"SHA-256      : {report['unique_sha256']} unique ({report['duplicate_binaries']} duplicates)")
    print(f"Metadata     : {report['metadata_status_counts']}")
    print(f"C2PA         : {report['c2pa_status_counts']}")
    print(f"AI Detection : {report['ai_status_counts']}")
    if args.with_ai and report["ai_benchmark"]["evaluated"] > 0:
        bm = report["ai_benchmark"]
        print(
            f"AI Accuracy  : {bm['correct']}/{bm['evaluated']} ({bm['accuracy']:.1%}) | "
            f"real={bm['by_class']['real']['correct']}/{bm['by_class']['real']['evaluated']} "
            f"fake={bm['by_class']['fake']['correct']}/{bm['by_class']['fake']['evaluated']}"
        )

    if args.output_json:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        args.output_json.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"Saved JSON report to {args.output_json}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
