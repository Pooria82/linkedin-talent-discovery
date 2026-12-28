"""Reproducible fictional fixture. No source files, network or real identities."""

import json
from pathlib import Path
from typing import Any

COUNT = 300
FIRST = "Aven Mira Olin Zevi Kira Lio Eska Neri Quinn Tavi Pella Renn Sora Yali Eno".split()
LAST = "Valewisp Solwyn Lunefall Aerwyn Fernway Indrel Halebrook Quorren Briova Fabletide Sylven Orilon Mistmere Brindel Kelvora Teylin Dovecrest Ruskwell Tindral Fenlow".split()
ROLES = [
    ("Backend Engineer", "Python SQL Docker FastAPI", "Builds APIs for real-time inventory tracking."),
    (
        "Product Designer",
        "Figma Research Prototyping",
        "Designs accessible onboarding flows for small teams.",
    ),
    ("Frontend Engineer", "TypeScript React CSS", "Maintains a component library for scheduling tools."),
    ("Data Scientist", "Python SQL Pandas", "Models seasonal demand for shared transport."),
    ("Platform Engineer", "Go Kubernetes Docker", "Automates service recovery across regions."),
    ("Product Manager", "Analytics Research Strategy", "Leads experiments to improve account setup."),
    ("Data Engineer", "Python Spark SQL", "Builds batch pipelines for warehouse reporting."),
    ("Mobile Engineer", "Kotlin Swift Testing", "Develops offline navigation for field teams."),
    ("QA Engineer", "TypeScript Playwright Testing", "Maintains automated checkout regression tests."),
    ("Security Engineer", "Go Python Linux", "Reviews access controls for internal services."),
    ("Full Stack Engineer", "TypeScript React Python", "Develops collaborative editing tools."),
    ("UX Researcher", "Research Figma Analytics", "Studies how new users explore data dashboards."),
]
COMPANIES = [
    ("Glintfern Labs", "Software"),
    ("Orbicove Works", "Logistics"),
    ("Flintkoi Studio", "Design"),
    ("Ternquill Systems", "Software"),
    ("Lumenhatch", "Education"),
    ("Cindervane", "Energy"),
    ("Wispdrift", "Transport"),
]
CITIES = [
    ("Aster Quay", "Lunavia"),
    ("Cloudmere", "Orivelle"),
    ("Velora Bay", "Fennara"),
    ("Thornlight", "Lunavia"),
    ("Glimmer Ridge", "Elowen Isles"),
]


def records() -> list[dict[str, Any]]:
    """Include missing fields, career transitions and one exact duplicate ID."""
    rows: list[dict[str, Any]] = []
    for i in range(COUNT):
        first, last = FIRST[i % len(FIRST)], LAST[i // len(FIRST)]
        title, stack, summary = ROLES[i % len(ROLES)]
        company, industry = COMPANIES[i % len(COMPANIES)]
        city, country = CITIES[(i * 3 + i // 15) % len(CITIES)]
        years = (7 + i * 7) % 19
        start = 2026 - min(years, 4)
        roles = [
            dict(title=title, company_name=company, start_date=str(start), is_primary=True, summary=summary)
        ]
        if years > 4:
            roles.append(
                dict(
                    title="Associate " + title,
                    company_name=COMPANIES[(i + 2) % 7][0],
                    start_date=str(2026 - years),
                    end_date=str(start),
                )
            )
        key = f"demo-{i + 1:03}"
        rows.append(
            dict(
                id=key,
                full_name=f"{first} {last}",
                first_name=first,
                last_name=last,
                job_title=title,
                job_company_name=company,
                job_company_industry=industry,
                location_name=f"{city}, {country}",
                location_country=country,
                location_locality=city,
                location_geo=f"{i % 40},{i % 80}",
                inferred_years_experience=years if i % 29 != 28 else None,
                inferred_salary=f"{50000 + years * 4000}-{65000 + years * 4000}" if i % 7 != 6 else None,
                skills=stack.split()
                + [["Git", "Agile", "Mentoring", "Documentation", "Accessibility"][i % 5]]
                if i % 31 != 30
                else [],
                experience=roles if i % 29 != 28 else [],
                summary=summary if i % 13 != 12 else None,
                education=[
                    dict(
                        school_name="Cloudmere Institute",
                        degrees=["BSc"],
                        majors=["Design" if "Design" in title else "Computing"],
                    )
                ]
                if i % 3
                else [],
                emails=[dict(address=f"{key}@example.invalid")] if i % 4 else [],
            )
        )
    return [*rows, rows[0].copy()]


def payload() -> bytes:
    """Return canonical seed bytes independent of system locale and line endings."""
    return json.dumps(records(), separators=(",", ":"), sort_keys=True).encode()


if __name__ == "__main__":
    import sys

    Path(sys.argv[1]).write_bytes(payload())
