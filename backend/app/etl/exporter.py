"""
Dataset export utility to produce clean canonical JSON and CSV datasets.

Provides programmatic and CLI interfaces to ingest multi-format datasets,
apply normalization rules, and export standardized 'linkedin_clean.json' and 'linkedin_clean.csv' files.

Documentation references:
- Python Argparse Module: https://docs.python.org/3/library/argparse.html
- Python CSV Module: https://docs.python.org/3/library/csv.html
- Python JSON Module: https://docs.python.org/3/library/json.html
"""

import argparse
import csv
import json
import logging
import sys
import time
from pathlib import Path
from typing import List, Optional, Tuple

from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import CanonicalProfile

logger = logging.getLogger(__name__)


def export_profiles_to_json(
    profiles: List[CanonicalProfile],
    output_path: Path,
    indent: Optional[int] = 2,
) -> Path:
    """
    Export canonical profiles to formatted JSON file.

    Args:
        profiles: List of validated CanonicalProfile models.
        output_path: Target filesystem path.
        indent: Optional indentation spaces for readability.

    Returns:
        Path to the written JSON file.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = [p.model_dump(by_alias=True) for p in profiles]
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(serialized, f, indent=indent, ensure_ascii=False)
    logger.info("Exported %d profiles to JSON: %s", len(profiles), output_path)
    return output_path


def export_profiles_to_csv(
    profiles: List[CanonicalProfile],
    output_path: Path,
) -> Path:
    """
    Export canonical profiles to a flattened, comprehensive RFC 4180 CSV file.

    Args:
        profiles: List of validated CanonicalProfile models.
        output_path: Target filesystem path.

    Returns:
        Path to the written CSV file.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if not profiles:
        output_path.touch(exist_ok=True)
        return output_path

    fieldnames = [
        "id",
        "fullName",
        "firstName",
        "lastName",
        "gender",
        "primaryJobTitle",
        "primaryJobRole",
        "primaryJobLevels",
        "primaryCompanyName",
        "primaryCompanyIndustry",
        "primaryCompanySize",
        "location",
        "locality",
        "region",
        "country",
        "continent",
        "latitude",
        "longitude",
        "inferredYearsExperience",
        "experienceTier",
        "inferredSalaryRange",
        "salaryMin",
        "salaryMax",
        "primaryEmail",
        "phoneNumbers",
        "linkedinUrl",
        "skills",
        "skillsCount",
        "experiencesCount",
        "educationCount",
        "searchBlob",
    ]

    with open(output_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for p in profiles:
            coords = p.location.coordinates
            writer.writerow({
                "id": p.id,
                "fullName": p.full_name,
                "firstName": p.first_name or "",
                "lastName": p.last_name or "",
                "gender": p.gender or "",
                "primaryJobTitle": p.primary_job_title or "",
                "primaryJobRole": p.primary_job_role or "",
                "primaryJobLevels": "; ".join(p.primary_job_levels),
                "primaryCompanyName": p.primary_company_name or "",
                "primaryCompanyIndustry": p.primary_company_industry or "",
                "primaryCompanySize": p.primary_company_size or "",
                "location": p.location.formatted,
                "locality": p.location.locality or "",
                "region": p.location.region or "",
                "country": p.location.country or "",
                "continent": p.location.continent or "",
                "latitude": coords.lat if coords else "",
                "longitude": coords.lon if coords else "",
                "inferredYearsExperience": p.inferred_years_experience if p.inferred_years_experience is not None else "",
                "experienceTier": ProfileSanitizer.categorize_experience_tier(p.inferred_years_experience),
                "inferredSalaryRange": p.inferred_salary_range or "",
                "salaryMin": p.salary_min if p.salary_min is not None else "",
                "salaryMax": p.salary_max if p.salary_max is not None else "",
                "primaryEmail": p.primary_email or "",
                "phoneNumbers": "; ".join(p.phone_numbers),
                "linkedinUrl": p.linkedin_url or "",
                "skills": ", ".join(p.skills),
                "skillsCount": len(p.skills),
                "experiencesCount": len(p.experiences),
                "educationCount": len(p.education),
                "searchBlob": p.search_blob or "",
            })

    logger.info("Exported %d profiles to CSV: %s", len(profiles), output_path)
    return output_path


def run_export(
    input_file: Optional[Path] = None,
    output_dir: Optional[Path] = None,
    limit: Optional[int] = None,
    pretty: bool = True,
) -> Tuple[Path, Path]:
    """
    Ingest source dataset, apply sanitization rules, and export clean canonical files.

    Args:
        input_file: Optional path to input file. Defaults to '300 user linkedin.txt' or 'data/sample_input.csv'.
        output_dir: Optional output directory. Defaults to 'data/output/'.
        limit: Optional record slice limit.
        pretty: Whether to format JSON with 2-space indentation.

    Returns:
        Tuple of (json_path, csv_path).
    """
    base_dir = Path(__file__).resolve().parent.parent.parent.parent

    # Resolve input file
    resolved_input: Path
    if input_file and Path(input_file).exists():
        resolved_input = Path(input_file)
    elif (base_dir / "300 user linkedin.txt").exists():
        resolved_input = base_dir / "300 user linkedin.txt"
    elif (base_dir / "data" / "sample_input.csv").exists():
        resolved_input = base_dir / "data" / "sample_input.csv"
    else:
        raise FileNotFoundError(
            "No input dataset found. Please provide --input or place '300 user linkedin.txt' in workspace root."
        )

    # Resolve output directory
    target_dir = Path(output_dir) if output_dir else (base_dir / "data" / "output")
    target_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Ingesting dataset from %s...", resolved_input)
    parser = MultiFormatParser()
    raw_records, metrics = parser.parse(resolved_input)

    logger.info("Sanitizing %d raw records...", len(raw_records))
    profiles = ProfileSanitizer.sanitize_records(raw_records)

    if limit and limit > 0:
        profiles = profiles[:limit]

    json_path = target_dir / "linkedin_clean.json"
    csv_path = target_dir / "linkedin_clean.csv"

    export_profiles_to_json(profiles, json_path, indent=2 if pretty else None)
    export_profiles_to_csv(profiles, csv_path)

    return json_path, csv_path


def main() -> None:
    """CLI entry point for dataset exporter."""
    parser = argparse.ArgumentParser(
        description="LinkedIn Profile Dataset Exporter - Normalize and export canonical JSON and CSV."
    )
    parser.add_argument(
        "-i", "--input",
        type=Path,
        default=None,
        help="Path to source dataset file (TXT, CSV, or JSON).",
    )
    parser.add_argument(
        "-o", "--output-dir",
        type=Path,
        default=None,
        help="Target directory for exported clean files (defaults to data/output).",
    )
    parser.add_argument(
        "-l", "--limit",
        type=int,
        default=None,
        help="Optional maximum number of records to export.",
    )
    parser.add_argument(
        "--compact",
        action="store_true",
        help="Generate compact minified JSON without indentation.",
    )

    args = parser.parse_args()

    start_time = time.perf_counter()
    try:
        json_file, csv_file = run_export(
            input_file=args.input,
            output_dir=args.output_dir,
            limit=args.limit,
            pretty=not args.compact,
        )
        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        print(f"Successfully exported clean datasets in {elapsed_ms:.2f} ms:")
        print(f"  JSON: {json_file}")
        print(f"  CSV:  {csv_file}")
    except Exception as err:
        print(f"Export failed: {err}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
