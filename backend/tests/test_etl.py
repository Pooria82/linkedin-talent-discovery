"""
Unit and integration tests for MultiFormatParser and ProfileSanitizer.
"""

import io
import json
import time
from pathlib import Path

import pytest

from app.etl.parser import FormatType, MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import CanonicalProfile


@pytest.fixture
def parser() -> MultiFormatParser:
    return MultiFormatParser()


@pytest.fixture
def sample_csv_content() -> str:
    return (
        "id,full_name,job_title,job_company_name,location_name,skills\n"
        '101,"Alice Smith","Senior Engineer","Acme Corp","San Francisco, CA","[\'python\', \'fastapi\']"\n'
        '102,"Bob Jones","Product Manager","Tech Inc","New York, NY","[\'agile\', \'scrum\']"\n'
    )


@pytest.fixture
def sample_json_content() -> str:
    return json.dumps(
        [
            {
                "id": "201",
                "full_name": "Carol White",
                "job_title": "Data Scientist",
                "job_company_name": "AI Labs",
                "location_name": "Boston, MA",
                "skills": ["machine learning", "pytorch"],
            },
            {
                "id": "202",
                "full_name": "David Brown",
                "job_title": "DevOps Specialist",
                "job_company_name": "Cloud Hub",
                "location_name": "Seattle, WA",
                "skills": ["docker", "kubernetes"],
            },
        ]
    )


@pytest.fixture
def sample_jsonl_content() -> str:
    line1 = json.dumps({"id": "301", "full_name": "Eve Adams", "job_title": "Architect"})
    line2 = json.dumps({"id": "302", "full_name": "Frank Miller", "job_title": "Consultant"})
    return f"{line1}\n{line2}\n"


@pytest.fixture
def sample_broken_txt_content() -> str:
    return (
        "H:\\Dump\\linkedin\\part-00001.csv(10): id,full_name,job_title,job_company_name,location_name,skills\n"
        'H:\\Dump\\linkedin\\part-00001.csv(11): 401,"Grace Hopper","Chief Scientist","Navy","Arlington, VA","[\'compilers\', \'cobol\']"\n'
        'H:\\Dump\\linkedin\\part-00001.csv(12): 402,"Alan Turing",\n'
        'H:\\Dump\\linkedin\\part-00001.csv(13): "Cryptanalyst","Bletchley Park","London, UK","[\'cryptography\', \'logic\']"\n'
    )


# --- Format Detection Tests ---

def test_detect_format_json_array(parser: MultiFormatParser, sample_json_content: str):
    assert parser.detect_format(sample_json_content) == FormatType.JSON


def test_detect_format_json_wrapper(parser: MultiFormatParser):
    content = json.dumps({"profiles": [{"id": 1, "name": "Test"}]})
    assert parser.detect_format(content) == FormatType.JSON


def test_detect_format_jsonl(parser: MultiFormatParser, sample_jsonl_content: str):
    assert parser.detect_format(sample_jsonl_content) == FormatType.JSONL


def test_detect_format_csv(parser: MultiFormatParser, sample_csv_content: str):
    assert parser.detect_format(sample_csv_content) == FormatType.CSV


def test_detect_format_txt_artifacts(parser: MultiFormatParser, sample_broken_txt_content: str):
    assert parser.detect_format(sample_broken_txt_content) == FormatType.TXT


def test_detect_format_extension_fallback(parser: MultiFormatParser):
    assert parser.detect_format("", filename="data.csv") == FormatType.CSV
    assert parser.detect_format("", filename="dataset.json") == FormatType.JSON
    assert parser.detect_format("", filename="profiles.jsonl") == FormatType.JSONL
    assert parser.detect_format("", filename="raw.txt") == FormatType.TXT


# --- CSV Parsing Tests ---

def test_parse_csv_records(parser: MultiFormatParser, sample_csv_content: str):
    records = parser.parse_csv(sample_csv_content)
    assert len(records) == 2
    assert records[0]["id"] == "101"
    assert records[0]["full_name"] == "Alice Smith"
    assert records[0]["job_title"] == "Senior Engineer"
    assert records[1]["id"] == "102"
    assert records[1]["full_name"] == "Bob Jones"


def test_parse_csv_semicolon_delimited(parser: MultiFormatParser):
    semicolon_csv = (
        "id;full_name;job_title\n"
        "501;Sarah Connor;Security Specialist\n"
        "502;John Connor;Field Leader\n"
    )
    records = parser.parse_csv(semicolon_csv)
    assert len(records) == 2
    assert records[0]["full_name"] == "Sarah Connor"
    assert records[1]["full_name"] == "John Connor"


# --- JSON & JSONL Parsing Tests ---

def test_parse_json_array(parser: MultiFormatParser, sample_json_content: str):
    records = parser.parse_json(sample_json_content)
    assert len(records) == 2
    assert records[0]["id"] == "201"
    assert records[0]["full_name"] == "Carol White"
    assert records[1]["id"] == "202"
    assert records[1]["skills"] == ["docker", "kubernetes"]


def test_parse_json_wrapped_dict(parser: MultiFormatParser):
    wrapped = json.dumps({
        "data": [
            {"id": "601", "full_name": "Neo Anderson", "job_title": "Programmer"},
            {"id": "602", "full_name": "Trinity", "job_title": "Security Analyst"},
        ]
    })
    records = parser.parse_json(wrapped)
    assert len(records) == 2
    assert records[0]["full_name"] == "Neo Anderson"
    assert records[1]["full_name"] == "Trinity"


def test_parse_jsonl(parser: MultiFormatParser, sample_jsonl_content: str):
    records = parser.parse_json(sample_jsonl_content)
    assert len(records) == 2
    assert records[0]["id"] == "301"
    assert records[0]["full_name"] == "Eve Adams"
    assert records[1]["id"] == "302"
    assert records[1]["full_name"] == "Frank Miller"


# --- Raw TXT Repair Tests ---

def test_parse_txt_broken_lines_cleanup(parser: MultiFormatParser, sample_broken_txt_content: str):
    records = parser.parse_txt(sample_broken_txt_content)
    assert len(records) == 2
    assert records[0]["id"] == "401"
    assert records[0]["full_name"] == "Grace Hopper"
    assert records[0]["job_company_name"] == "Navy"

    # Verifies that split lines for Alan Turing were stitched back together
    assert records[1]["id"] == "402"
    assert records[1]["full_name"] == "Alan Turing"
    assert records[1]["job_title"] == "Cryptanalyst"
    assert records[1]["job_company_name"] == "Bletchley Park"


# --- Unified Parser Entry Point & Streams ---

def test_unified_parse_with_bytes(parser: MultiFormatParser, sample_csv_content: str):
    content_bytes = sample_csv_content.encode("utf-8")
    records, metrics = parser.parse(content_bytes, format_hint=FormatType.CSV)
    assert len(records) == 2
    assert metrics.record_count == 2
    assert metrics.detected_format == FormatType.CSV
    assert metrics.duration_ms > 0
    assert metrics.total_bytes == len(content_bytes)


def test_unified_parse_with_stringio(parser: MultiFormatParser, sample_json_content: str):
    stream = io.StringIO(sample_json_content)
    records, metrics = parser.parse(stream, filename="profiles.json")
    assert len(records) == 2
    assert metrics.detected_format == FormatType.JSON
    assert metrics.record_count == 2


# --- Sanitizer & CanonicalProfile Transformation Tests ---

def test_sanitizer_salary_parsing():
    s_min, s_max = ProfileSanitizer.parse_salary_range("85,000-100,000")
    assert s_min == 85000.0
    assert s_max == 100000.0

    s_min, s_max = ProfileSanitizer.parse_salary_range("$120k-$150k")
    assert s_min == 120000.0
    assert s_max == 150000.0

    s_min, s_max = ProfileSanitizer.parse_salary_range("$90,000")
    assert s_min == 90000.0
    assert s_max == 90000.0


def test_sanitizer_experience_tiers():
    assert ProfileSanitizer.categorize_experience_tier(1.5) == "0-2 years (Entry)"
    assert ProfileSanitizer.categorize_experience_tier(4.0) == "3-5 years (Mid-Level)"
    assert ProfileSanitizer.categorize_experience_tier(8.0) == "6-10 years (Senior)"
    assert ProfileSanitizer.categorize_experience_tier(15.0) == "10+ years (Lead/Principal)"
    assert ProfileSanitizer.categorize_experience_tier(None) == "Unknown"


def test_sanitizer_skills_normalization():
    raw_skills = [" Python ", "python", "FASTAPI", "fastapi ", "Docker"]
    normalized = ProfileSanitizer.normalize_skills(raw_skills)
    assert normalized == ["python", "fastapi", "docker"]


def test_sanitize_full_profile():
    raw_dict = {
        "id": "test-uuid-001",
        "full_name": "Jane Doe",
        "first_name": "Jane",
        "last_name": "Doe",
        "job_title": "Principal Architect",
        "job_company_name": "Enterprise Inc",
        "job_company_industry": "Information Technology",
        "inferred_salary": "140,000-180,000",
        "inferred_years_experience": "14",
        "location_name": "Austin, Texas, United States",
        "location_geo": "30.26,-97.74",
        "skills": "['Cloud Architecture', 'Python', 'Kubernetes']",
        "emails": "[{'address': 'jane@enterprise.com', 'type': 'professional'}]",
        "phone_numbers": "['+15125550199']",
        "experience": (
            "[{'company': {'name': 'Enterprise Inc', 'size': '1000+'}, "
            "'title': {'name': 'Principal Architect', 'role': 'engineering'}, "
            "'is_primary': True, 'start_date': '2020-01'}]"
        ),
        "education": (
            "[{'school': {'name': 'UT Austin'}, "
            "'degrees': ['Master of Science'], 'majors': ['Computer Science']}]"
        ),
    }

    profile = ProfileSanitizer.sanitize_record(raw_dict)
    assert isinstance(profile, CanonicalProfile)
    assert profile.id == "test-uuid-001"
    assert profile.full_name == "Jane Doe"
    assert profile.salary_min == 140000.0
    assert profile.salary_max == 180000.0
    assert profile.inferred_years_experience == 14.0
    assert profile.primary_email == "jane@enterprise.com"
    assert len(profile.skills_normalized) == 3
    assert "cloud architecture" in profile.skills_normalized
    assert profile.location.coordinates is not None
    assert profile.location.coordinates.lat == 30.26
    assert profile.location.coordinates.lon == -97.74
    assert len(profile.experiences) == 1
    assert profile.experiences[0].company_name == "Enterprise Inc"
    assert profile.experiences[0].is_primary is True
    assert len(profile.education) == 1
    assert profile.education[0].school_name == "UT Austin"
    assert "Enterprise Inc" in (profile.search_blob or "")
    assert "Jane Doe" in (profile.search_blob or "")


# --- Performance Benchmark ---

def test_performance_benchmark_raw_dataset(parser: MultiFormatParser):
    dataset_path = Path(__file__).resolve().parent.parent.parent / "data" / "candidates_300.txt"
    if not dataset_path.exists():
        dataset_path = Path(__file__).resolve().parent.parent.parent / "300 user linkedin.txt"
    if not dataset_path.exists():
        pytest.skip("Raw candidates_300.txt dataset not found")

    start_time = time.perf_counter()
    records, metrics = parser.parse(dataset_path)
    profiles = ProfileSanitizer.sanitize_records(records)
    total_elapsed_ms = (time.perf_counter() - start_time) * 1000.0

    assert len(records) >= 295
    assert len(profiles) >= 295
    # Strict performance budget: parsing, full healing, and sanitization of ~300 records under 1000ms
    assert total_elapsed_ms < 1000.0, f"ETL pipeline took {total_elapsed_ms:.2f}ms, exceeding 1000ms budget"
