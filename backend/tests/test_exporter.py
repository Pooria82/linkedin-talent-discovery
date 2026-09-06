"""
Automated tests for dataset exporter utility using the full 300-record dataset.
"""

import csv
import json
import time
from pathlib import Path

import pytest

from app.etl.exporter import export_profiles_to_csv, export_profiles_to_json, run_export
from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import CanonicalProfile, LocationInfo


@pytest.fixture
def sample_profiles() -> list[CanonicalProfile]:
    return [
        CanonicalProfile(
            id="test-exp-1",
            fullName="Ada Lovelace",
            primaryJobTitle="Computing Pioneer",
            primaryCompanyName="Analytical Engines Ltd",
            location=LocationInfo(formatted="London, United Kingdom", country="United Kingdom"),
            skills=["algorithms", "mathematics"],
            inferredYearsExperience=10.0,
            salaryMin=120000.0,
            salaryMax=150000.0,
        ),
        CanonicalProfile(
            id="test-exp-2",
            fullName="Charles Babbage",
            primaryJobTitle="Mechanical Engineer",
            primaryCompanyName="Analytical Engines Ltd",
            location=LocationInfo(formatted="London, United Kingdom", country="United Kingdom"),
            skills=["hardware", "prototyping"],
            inferredYearsExperience=20.0,
            salaryMin=140000.0,
            salaryMax=170000.0,
        ),
    ]


def test_export_profiles_isolated(tmp_path: Path, sample_profiles: list[CanonicalProfile]):
    """Test JSON and CSV exports with synthetic profile objects."""
    json_path = tmp_path / "out.json"
    csv_path = tmp_path / "out.csv"

    export_profiles_to_json(sample_profiles, json_path)
    export_profiles_to_csv(sample_profiles, csv_path)

    assert json_path.exists()
    assert csv_path.exists()

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    assert len(data) == 2
    assert data[0]["fullName"] == "Ada Lovelace"
    assert data[1]["fullName"] == "Charles Babbage"

    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        rows = list(reader)
    assert len(rows) == 2
    assert rows[0]["fullName"] == "Ada Lovelace"
    assert rows[0]["primaryJobTitle"] == "Computing Pioneer"
    assert rows[1]["fullName"] == "Charles Babbage"
    assert "experienceTier" in rows[0]


def test_export_full_300_dataset(tmp_path: Path):
    """
    Test full 300-record dataset ingestion, canonical sanitization, and dual export.
    Validates data integrity, completeness, round-trip serialization, and performance.
    """
    dataset_path = Path(__file__).resolve().parent.parent.parent / "data" / "candidates_300.txt"
    if not dataset_path.exists():
        dataset_path = Path(__file__).resolve().parent.parent.parent / "300 user linkedin.txt"
    if not dataset_path.exists():
        pytest.skip("Dataset file candidates_300.txt not found.")

    start_time = time.perf_counter()

    json_file, csv_file = run_export(
        input_file=dataset_path,
        output_dir=tmp_path,
    )

    elapsed_ms = (time.perf_counter() - start_time) * 1000.0

    # 1. Verify file generation
    assert json_file.exists(), "linkedin_clean.json was not generated."
    assert csv_file.exists(), "linkedin_clean.csv was not generated."

    # 2. Validate JSON output
    with open(json_file, "r", encoding="utf-8") as f:
        json_records = json.load(f)

    assert isinstance(json_records, list)
    # The dataset contains ~298 clean profiles
    assert len(json_records) >= 295, f"Expected >= 295 profiles, got {len(json_records)}"

    # Validate schema of every exported JSON profile
    for idx, item in enumerate(json_records):
        assert "id" in item and item["id"], f"Record {idx} missing ID"
        assert "fullName" in item and item["fullName"], f"Record {idx} missing fullName"
        assert "location" in item, f"Record {idx} missing location"
        # Round-trip Pydantic validation
        validated = CanonicalProfile.model_validate(item)
        assert validated.full_name == item["fullName"]

    # 3. Validate CSV output
    with open(csv_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        csv_rows = list(reader)

    assert len(csv_rows) == len(json_records), (
        f"Row count mismatch between JSON ({len(json_records)}) and CSV ({len(csv_rows)})"
    )

    expected_headers = [
        "id", "fullName", "primaryJobTitle", "primaryCompanyName",
        "primaryCompanyIndustry", "location", "country", "experienceTier",
        "salaryMin", "salaryMax", "skills", "skillsCount", "searchBlob"
    ]
    for h in expected_headers:
        assert h in reader.fieldnames, f"CSV missing expected header: {h}"

    # Verify first row consistency between JSON and CSV
    assert csv_rows[0]["id"] == str(json_records[0]["id"])
    assert csv_rows[0]["fullName"] == json_records[0]["fullName"]

    # 4. Performance Benchmark (< 1200ms for full pipeline + file writes)
    assert elapsed_ms < 1200.0, f"Full export took {elapsed_ms:.2f}ms, exceeding 1200ms budget"
