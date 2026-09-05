"""
Dataset export utility to produce clean canonical JSON and CSV samples.

Documentation references:
- Python CSV Module: https://docs.python.org/3/library/csv.html
- Python JSON Module: https://docs.python.org/3/library/json.html
"""

import csv
import json
import logging
from pathlib import Path
from typing import List, Optional

from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import CanonicalProfile

logger = logging.getLogger(__name__)


def export_profiles_to_json(profiles: List[CanonicalProfile], output_path: Path) -> None:
    """Export canonical profiles to formatted JSON."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    dicts = [p.model_dump(by_alias=True) for p in profiles]
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(dicts, f, indent=2, ensure_ascii=False)
    logger.info("Exported %d profiles to JSON: %s", len(profiles), output_path)


def export_profiles_to_csv(profiles: List[CanonicalProfile], output_path: Path) -> None:
    """Export canonical profiles to a flattened, clean CSV file."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if not profiles:
        return

    fieldnames = [
        "id",
        "fullName",
        "firstName",
        "lastName",
        "gender",
        "primaryJobTitle",
        "primaryCompanyName",
        "primaryCompanyIndustry",
        "primaryCompanySize",
        "location",
        "country",
        "inferredYearsExperience",
        "salaryMin",
        "salaryMax",
        "inferredSalaryRange",
        "primaryEmail",
        "skills",
        "linkedinUrl",
    ]

    with open(output_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for p in profiles:
            writer.writerow({
                "id": p.id,
                "fullName": p.full_name,
                "firstName": p.first_name or "",
                "lastName": p.last_name or "",
                "gender": p.gender or "",
                "primaryJobTitle": p.primary_job_title or "",
                "primaryCompanyName": p.primary_company_name or "",
                "primaryCompanyIndustry": p.primary_company_industry or "",
                "primaryCompanySize": p.primary_company_size or "",
                "location": p.location.formatted,
                "country": p.location.country or "",
                "inferredYearsExperience": p.inferred_years_experience or "",
                "salaryMin": p.salary_min or "",
                "salaryMax": p.salary_max or "",
                "inferredSalaryRange": p.inferred_salary_range or "",
                "primaryEmail": p.primary_email or "",
                "skills": ", ".join(p.skills[:10]),
                "linkedinUrl": p.linkedin_url or "",
            })
    logger.info("Exported %d profiles to CSV: %s", len(profiles), output_path)


def run_export(
    input_file: Optional[Path] = None,
    output_dir: Optional[Path] = None,
    limit: Optional[int] = None,
) -> None:
    """Ingest raw dataset, sanitize, and export sample files."""
    base_dir = Path(__file__).resolve().parent.parent.parent.parent
    input_path = input_file or (base_dir / "data" / "sample_input.csv")
    if not input_path.exists():
        input_path = base_dir / "300 user linkedin.txt"
    target_dir = output_dir or (base_dir / "data" / "output")


    if not input_path.exists():
        logger.warning("Input file %s does not exist; skipping export.", input_path)
        return

    parser = MultiFormatParser()
    raw_records, metrics = parser.parse(input_path)
    profiles = ProfileSanitizer.sanitize_records(raw_records)

    # 1. Export 50-item preview samples
    sample_subset = profiles[:50]
    sample_json = target_dir / "sample.json"
    sample_csv = target_dir / "sample.csv"
    export_profiles_to_json(sample_subset, sample_json)
    export_profiles_to_csv(sample_subset, sample_csv)

    # 2. Export full sanitized dataset
    clean_json = target_dir / "linkedin_clean.json"
    clean_csv = target_dir / "linkedin_clean.csv"
    export_profiles_to_json(profiles, clean_json)
    export_profiles_to_csv(profiles, clean_csv)

    print(f"Exported {len(sample_subset)} preview samples to {sample_json} and {sample_csv}")
    print(f"Exported {len(profiles)} full clean records to {clean_json} and {clean_csv}")


if __name__ == "__main__":
    run_export()

