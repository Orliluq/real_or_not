from __future__ import annotations

import shutil
from pathlib import Path

import pytest

from scripts.eval_kaggle_forensics import (
    discover_labeled_images,
    evaluate_samples,
    sample_stratified,
)

FIXTURES_DIR = Path(__file__).parent / "fixtures"


def test_discover_and_stratified_sample(tmp_path: Path) -> None:
    real_dir = tmp_path / "Data Set 1" / "Data Set 1" / "test" / "real"
    fake_dir = tmp_path / "Data Set 1" / "Data Set 1" / "test" / "fake"
    real_dir.mkdir(parents=True)
    fake_dir.mkdir(parents=True)

    shutil.copy(FIXTURES_DIR / "earth_apollo17.jpg", real_dir / "real_01.jpg")
    shutil.copy(FIXTURES_DIR / "verify.jpeg", real_dir / "real_02.jpeg")
    shutil.copy(FIXTURES_DIR / "C.jpg", fake_dir / "fake_01.jpg")
    (fake_dir / "ignored.txt").write_text("not an image", encoding="utf-8")

    buckets = discover_labeled_images(tmp_path, subset="Data Set 1", split="test")
    assert len(buckets["real"]) == 2
    assert len(buckets["fake"]) == 1

    sampled = sample_stratified(buckets, limit_per_class=1, seed=42)
    assert [label for label, _ in sampled] == ["real", "fake"]


@pytest.mark.asyncio
async def test_evaluate_samples_local_forensic_pipeline(tmp_path: Path) -> None:
    real_dir = tmp_path / "real"
    fake_dir = tmp_path / "fake"
    real_dir.mkdir()
    fake_dir.mkdir()

    real_img = real_dir / "apollo.jpg"
    fake_img = fake_dir / "synthetic_c.jpg"
    shutil.copy(FIXTURES_DIR / "earth_apollo17.jpg", real_img)
    shutil.copy(FIXTURES_DIR / "C.jpg", fake_img)

    report = await evaluate_samples(
        [("real", real_img), ("fake", fake_img)],
        with_ai=False,
    )

    assert report["total_samples"] == 2
    assert report["valid_samples"] == 2
    assert report["invalid_samples"] == 0
    assert report["unique_sha256"] == 2
    assert report["ai_status_counts"] == {"AI_DETECTION_SKIPPED_BY_USER": 2}
    assert report["ai_benchmark"]["enabled"] is False


@pytest.mark.asyncio
async def test_curated_kaggle_sample_fixture_zero_cost() -> None:
    sample_root = Path(__file__).parent / "fixtures" / "kaggle_sample"
    buckets = discover_labeled_images(sample_root)
    assert len(buckets["real"]) == 3
    assert len(buckets["fake"]) == 3

    sampled = sample_stratified(buckets, limit_per_class=3, seed=42)
    report = await evaluate_samples(sampled, with_ai=False)

    assert report["total_samples"] == 6
    assert report["valid_samples"] == 6
    assert report["invalid_samples"] == 0
    assert report["unique_sha256"] == 6
    assert report["ai_status_counts"] == {"AI_DETECTION_SKIPPED_BY_USER": 6}
    assert report["ai_benchmark"]["enabled"] is False


def test_zero_limit_returns_empty_and_mismatched_split_rejected(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    sample_root = Path(__file__).parent / "fixtures" / "kaggle_sample"
    buckets = discover_labeled_images(sample_root, split="test")
    assert sample_stratified(buckets, limit_per_class=0, seed=42) == []

    # Bundled sample manifest declares split="test", so asking for "train" returns empty
    mismatched = discover_labeled_images(sample_root, split="train")
    assert mismatched == {"real": [], "fake": []}

    # Relative "." inside a subset folder still matches the subset name via .resolve()
    subset_dir = tmp_path / "Data Set 1"
    (subset_dir / "test" / "real").mkdir(parents=True)
    (subset_dir / "test" / "fake").mkdir(parents=True)
    shutil.copy(FIXTURES_DIR / "earth_apollo17.jpg", subset_dir / "test" / "real" / "r1.jpg")
    shutil.copy(FIXTURES_DIR / "C.jpg", subset_dir / "test" / "fake" / "f1.jpg")
    monkeypatch.chdir(subset_dir)
    rel_buckets = discover_labeled_images(Path("."), subset="Data Set 1", split="test")
    assert len(rel_buckets["real"]) == 1
    assert len(rel_buckets["fake"]) == 1
