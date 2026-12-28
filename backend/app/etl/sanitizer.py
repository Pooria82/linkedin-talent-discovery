"""
Data sanitization and canonical profile transformation engine.

Handles safe evaluation of nested Python literals, normalization of skills,
standardization of educational degrees, salary range extraction, experience duration calculation,
and transformation into validated CanonicalProfile models.

Documentation references:
- Python AST Module: https://docs.python.org/3/library/ast.html#ast.literal_eval
- Python Regular Expressions: https://docs.python.org/3/library/re.html
- Pydantic V2 Models: https://docs.pydantic.dev/latest/concepts/models/
"""

import ast
import json
import logging
import re
import uuid
from typing import Any, Dict, List, Optional, Set, Tuple

from app.models.profile import (
    CanonicalProfile,
    ContactEmail,
    EducationItem,
    ExperienceItem,
    LocationCoordinates,
    LocationInfo,
    SocialProfile,
)

logger = logging.getLogger(__name__)


class ProfileSanitizer:
    """Transforms raw heterogeneous profile dictionaries into validated CanonicalProfile entities."""

    # Compiled regex patterns for salary normalization
    SALARY_RANGE_PATTERN = re.compile(
        r"[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?\s*[-–—to]+\s*[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?"
    )
    SALARY_MIN_PATTERN = re.compile(
        r"(?:(?:over|above|min|minimum|more than|from|\>)\s*[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?|[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?\s*[\+])",
        re.IGNORECASE,
    )
    SALARY_MAX_PATTERN = re.compile(
        r"(?:(?:under|below|max|maximum|less than|up to|\<)\s*[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?)",
        re.IGNORECASE,
    )
    SALARY_SINGLE_PATTERN = re.compile(
        r"[\$]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?|\d+)\s*(?:k|K)?",
    )

    # Degree standardization mapping
    DEGREE_STANDARDIZATION_RULES = [
        (
            re.compile(r"\b(?:ph\.?d|doctorate|doctor of philosophy|dr\.?)\b", re.IGNORECASE),
            "Doctorate / Ph.D.",
        ),
        (
            re.compile(
                r"\b(?:master(?:'?s)?|m\.?s\.?|m\.?a\.?|mba|m\.?tech|m\.?eng|m\.?sc)\b", re.IGNORECASE
            ),
            "Master's",
        ),
        (
            re.compile(
                r"\b(?:bachelor(?:'?s)?|b\.?s\.?|b\.?a\.?|bba|b\.?tech|b\.?eng|b\.?sc)\b", re.IGNORECASE
            ),
            "Bachelor's",
        ),
        (re.compile(r"\b(?:associate(?:'?s)?|a\.?s\.?|a\.?a\.?)\b", re.IGNORECASE), "Associate's"),
        (re.compile(r"\b(?:diploma|certificate|certification)\b", re.IGNORECASE), "Certificate"),
        (re.compile(r"\b(?:high school|secondary)\b", re.IGNORECASE), "High School"),
    ]

    DATE_YEAR_PATTERN = re.compile(r"\b(19\d\d|20\d\d)\b")
    EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

    @classmethod
    def safe_eval_literal(cls, val: Any, default: Any = None) -> Any:
        """
        Safely parse string representations of Python lists or dictionaries with multi-layer fallback.

        Args:
            val: Input value (string representation or already parsed object).
            default: Default value returned on parsing failure.

        Returns:
            Parsed object or default value.
        """
        if val is None or val == "":
            return default if default is not None else []
        if isinstance(val, (list, dict)):
            return val
        if not isinstance(val, str):
            return default if default is not None else []

        val_str = val.strip()
        if not val_str or val_str.lower() in ("none", "null", "nan", "[]", "{}"):
            return default if default is not None else []

        # Strip wrapping extra quotes if present (e.g. '"[\'a\', \'b\']"')
        if (val_str.startswith('"') and val_str.endswith('"')) or (
            val_str.startswith("'") and val_str.endswith("'")
        ):
            inner = val_str[1:-1].strip()
            if (inner.startswith("[") and inner.endswith("]")) or (
                inner.startswith("{") and inner.endswith("}")
            ):
                val_str = inner

        # 1. Standard Python ast.literal_eval (properly parses commas inside quotes)
        try:
            res = ast.literal_eval(val_str)
            if isinstance(res, (list, dict)):
                return res
        except (ValueError, SyntaxError):
            pass

        # 2. Token sanitizer converting Python literals to JSON
        try:
            fixed_json = val_str
            fixed_json = re.sub(r"(?<=[:,\{\[\s])'([^']+)'(?=[:,\}\]\s])", r'"\1"', fixed_json)
            fixed_json = re.sub(r"^'|'$", '"', fixed_json)
            fixed_json = re.sub(r"\bTrue\b", "true", fixed_json)
            fixed_json = re.sub(r"\bFalse\b", "false", fixed_json)
            fixed_json = re.sub(r"\bNone\b", "null", fixed_json)
            return json.loads(fixed_json)
        except Exception:
            pass

        # 3. Delimiter fallback for bracketed string lists: e.g. "['item1', 'item2']"
        if val_str.startswith("[") and val_str.endswith("]"):
            inner = val_str[1:-1].strip()
            if inner:
                items = [item.strip().strip("'\"") for item in inner.split(",") if item.strip().strip("'\"")]
                if items:
                    return items

        logger.debug("Failed to parse literal string: %s...", val_str[:60])
        return default if default is not None else []

    @classmethod
    def parse_salary_range(cls, salary_str: Optional[str]) -> Tuple[Optional[float], Optional[float]]:
        """
        Parse salary ranges, thresholds, or single figures into numeric (min, max).
        Strictly rejects dates, company size ranges, phone numbers, and arbitrary numbers.

        Examples:
            - '85,000-100,000' -> (85000.0, 100000.0)
            - '$120k-$150k' -> (120000.0, 150000.0)
            - '$120,000+' -> (120000.0, None)
            - '<20,000' -> (None, 20000.0)
            - '$90,000' -> (90000.0, 90000.0)

        Args:
            salary_str: Input string containing salary specifications.

        Returns:
            Tuple of (min_salary, max_salary).
        """
        if not salary_str or not isinstance(salary_str, str):
            return None, None

        cleaned = salary_str.replace(",", "").strip()
        if not cleaned or cleaned.lower() in ("none", "null", "nan", "[]", "{}"):
            return None, None

        # Exclude dates (e.g. 2018-12-01, 2020-11)
        if re.match(r"^\d{4}-\d{2}(-\d{2})?$", cleaned):
            return None, None

        # Exclude typical company size representations (e.g. 1-10, 11-50, 10001+)
        if re.match(r"^(?:1-10|11-50|51-200|201-500|501-1000|1001-5000|5001-10000|10001\+)$", cleaned):
            return None, None

        # 1. Range pattern: 85000-100000 or $85k-$100k
        range_match = cls.SALARY_RANGE_PATTERN.search(cleaned)
        if range_match:
            raw_min, raw_max = range_match.group(1), range_match.group(2)
            val_min = float(raw_min)
            val_max = float(raw_max)

            if "k" in salary_str.lower() or (
                val_min < 1000 and ("$" in salary_str or "k" in salary_str.lower())
            ):
                if val_min < 1000:
                    val_min *= 1000
                if val_max < 1000:
                    val_max *= 1000

            # Valid salary range in USD should have values >= $10,000
            if val_min >= 10000 or val_max >= 10000:
                return round(val_min, 2), round(val_max, 2)
            return None, None

        # 2. Minimum threshold: $120,000+ or Over $100k
        min_match = cls.SALARY_MIN_PATTERN.search(cleaned)
        if min_match:
            raw_val = min_match.group(1) or min_match.group(2)
            val = float(raw_val)
            if "k" in salary_str.lower() or (val < 1000 and ("$" in salary_str or "k" in salary_str.lower())):
                val *= 1000
            if val >= 10000:
                return round(val, 2), None
            return None, None

        # 3. Maximum threshold: Under $60,000 or Up to 80k or <20,000
        max_match = cls.SALARY_MAX_PATTERN.search(cleaned)
        if max_match:
            raw_val = max_match.group(1)
            val = float(raw_val)
            if "k" in salary_str.lower() or (val < 1000 and ("$" in salary_str or "k" in salary_str.lower())):
                val *= 1000
            if val >= 10000:
                return None, round(val, 2)
            return None, None

        # 4. Single value figure: $90,000 or 90k (Must have explicit $ or k or be a full formatted number >= 15000)
        single_match = cls.SALARY_SINGLE_PATTERN.search(cleaned)
        if single_match and ("$" in salary_str or "k" in salary_str.lower() or "," in salary_str):
            val = float(single_match.group(1))
            if "k" in salary_str.lower() or (val < 1000 and "$" in salary_str):
                val *= 1000
            if val >= 10000:
                return round(val, 2), round(val, 2)

        return None, None

    @classmethod
    def categorize_experience_tier(cls, years: Optional[float]) -> str:
        """Categorize years of experience into standardized search tiers."""
        if years is None or years < 0:
            return "Unknown"
        if years <= 2.0:
            return "0-2 years (Entry)"
        if years <= 5.0:
            return "3-5 years (Mid-Level)"
        if years <= 10.0:
            return "6-10 years (Senior)"
        return "10+ years (Lead/Principal)"

    @classmethod
    def compute_experience_years(
        cls,
        inferred_years: Optional[float],
        experiences: List[ExperienceItem],
    ) -> Optional[float]:
        """
        Derive total career duration from experience timeline if inferred_years is absent.
        """
        if inferred_years is not None and inferred_years >= 0:
            return round(inferred_years, 1)

        if not experiences:
            return None

        # Extract start and end years
        years_spanned: Set[int] = set()
        for exp in experiences:
            start_year = cls._extract_year(exp.start_date)
            end_year = cls._extract_year(exp.end_date)

            if start_year and end_year and end_year >= start_year:
                for y in range(start_year, end_year + 1):
                    years_spanned.add(y)
            elif start_year and not end_year:
                # Active/ongoing role
                years_spanned.add(start_year)

        if years_spanned:
            return float(len(years_spanned))

        return None

    @classmethod
    def _extract_year(cls, date_str: Optional[str]) -> Optional[int]:
        """Extract a 4-digit year from date strings like '2018-04', '2018', or '2018-04-12'."""
        if not date_str:
            return None
        match = cls.DATE_YEAR_PATTERN.search(str(date_str))
        if match:
            return int(match.group(1))
        return None

    @classmethod
    def normalize_skills(cls, skills: List[str]) -> List[str]:
        """
        Normalize skill tokens: strip whitespace, lowercase, eliminate junk, and deduplicate.
        Strips wrapping quote artifacts and excludes geographic locations accidentally mapped to skills.
        """
        seen: Set[str] = set()
        normalized: List[str] = []
        loc_stop_words = {
            "united states",
            "district of columbia",
            "north america",
            "europe",
            "south america",
            "asia",
            "africa",
            "australia",
            "unknown location",
            "afghanistan",
            "israel",
            "jordan",
            "canada",
            "united kingdom",
            "county",
        }
        for s in skills:
            if not s or not isinstance(s, str):
                continue
            item = s.strip().strip("'\"").lower()
            if not item or item.startswith("{") or item.startswith("["):
                continue
            if item in loc_stop_words:
                continue
            if (
                item.endswith(", united states")
                or item.endswith(", us")
                or item.endswith(", usa")
                or "united states" in item
            ):
                continue
            if any(
                marker in item
                for marker in [
                    "salt lake",
                    "boca raton",
                    "county, ",
                    "city, ",
                    ", california",
                    ", texas",
                    ", new york",
                    ", florida",
                    ", ohio",
                    ", utah",
                    ", indiana",
                    ", illinois",
                    ", georgia",
                    ", missouri",
                ]
            ):
                continue
            # Filter empty or trivial single-character non-letter tokens
            if len(item) > 1 and not item.isdigit() and item not in seen:
                seen.add(item)
                normalized.append(item)
            elif len(item) == 1 and item.isalpha() and item not in seen:
                seen.add(item)
                normalized.append(item)
        return normalized

    @classmethod
    def standardize_degree(cls, raw_degree: str) -> str:
        """Map raw degree description to standardized degree classification."""
        for pattern, standard in cls.DEGREE_STANDARDIZATION_RULES:
            if pattern.search(raw_degree):
                return standard
        return raw_degree.strip().title()

    @classmethod
    def normalize_url(cls, url: Optional[str], domain_prefix: Optional[str] = None) -> Optional[str]:
        """Ensure web addresses are clean, valid absolute URLs."""
        if not url or not isinstance(url, str):
            return None
        cleaned = url.strip()
        if not cleaned:
            return None
        if cleaned.startswith("http://") or cleaned.startswith("https://"):
            return cleaned
        if domain_prefix and not cleaned.startswith(domain_prefix):
            cleaned = f"{domain_prefix}/{cleaned.lstrip('/')}"
        return f"https://{cleaned}"

    @classmethod
    def parse_coordinates(cls, geo_str: Optional[str]) -> Optional[LocationCoordinates]:
        """Parse and validate 'lat,lon' coordinates within geographic boundaries."""
        if not geo_str or not isinstance(geo_str, str):
            return None
        parts = geo_str.split(",")
        if len(parts) == 2:
            try:
                lat = float(parts[0].strip())
                lon = float(parts[1].strip())
                # Validate coordinate ranges
                if -90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0:
                    return LocationCoordinates(lat=lat, lon=lon)
                logger.debug("Coordinates out of range: lat=%f, lon=%f", lat, lon)
                return None
            except ValueError:
                return None
        return None

    @classmethod
    def sanitize_emails(cls, raw_emails: Any) -> Tuple[List[ContactEmail], Optional[str]]:
        """Parse emails field into typed ContactEmail list and primary email."""
        parsed = cls.safe_eval_literal(raw_emails, default=[])
        emails: List[ContactEmail] = []
        primary_email: Optional[str] = None

        if isinstance(parsed, list):
            for item in parsed:
                if isinstance(item, dict) and "address" in item:
                    addr = str(item["address"]).strip()
                    if addr and cls.EMAIL_PATTERN.match(addr):
                        email_type = item.get("type") or "unknown"
                        emails.append(ContactEmail(address=addr, type=str(email_type)))
                        if not primary_email or email_type in ("professional", "current_professional"):
                            primary_email = addr
                elif isinstance(item, str) and item.strip():
                    addr = item.strip()
                    if cls.EMAIL_PATTERN.match(addr):
                        emails.append(ContactEmail(address=addr, type="unknown"))
                        if not primary_email:
                            primary_email = addr
        elif isinstance(parsed, str) and parsed.strip():
            addr = parsed.strip()
            if cls.EMAIL_PATTERN.match(addr):
                emails.append(ContactEmail(address=addr, type="unknown"))
                primary_email = addr

        return emails, primary_email

    @classmethod
    def sanitize_social_profiles(cls, raw: Dict[str, Any]) -> List[SocialProfile]:
        """Extract, normalize, and structure social network profiles."""
        socials: List[SocialProfile] = []

        # LinkedIn
        li_url = cls.normalize_url(raw.get("linkedin_url"), "linkedin.com/in")
        li_user = raw.get("linkedin_username")
        li_id = raw.get("linkedin_id")
        if li_url or li_user or li_id:
            socials.append(
                SocialProfile(
                    network="linkedin",
                    url=li_url,
                    username=str(li_user).strip() if li_user else None,
                    id=str(li_id).strip() if li_id is not None else None,
                )
            )

        # Facebook
        fb_url = cls.normalize_url(raw.get("facebook_url"), "facebook.com")
        fb_user = raw.get("facebook_username")
        fb_id = raw.get("facebook_id")
        if fb_url or fb_user or fb_id:
            socials.append(
                SocialProfile(
                    network="facebook",
                    url=fb_url,
                    username=str(fb_user).strip() if fb_user else None,
                    id=str(fb_id).strip() if fb_id is not None else None,
                )
            )

        # Twitter
        tw_url = cls.normalize_url(raw.get("twitter_url"), "twitter.com")
        tw_user = raw.get("twitter_username")
        if tw_url or tw_user:
            socials.append(
                SocialProfile(
                    network="twitter",
                    url=tw_url,
                    username=str(tw_user).strip() if tw_user else None,
                )
            )

        # GitHub
        gh_url = cls.normalize_url(raw.get("github_url"), "github.com")
        gh_user = raw.get("github_username")
        if gh_url or gh_user:
            socials.append(
                SocialProfile(
                    network="github",
                    url=gh_url,
                    username=str(gh_user).strip() if gh_user else None,
                )
            )

        return socials

    @classmethod
    def sanitize_experiences(cls, raw_exp: Any) -> List[ExperienceItem]:
        """Parse raw experience list into typed ExperienceItem models with normalized titles and companies."""
        parsed = cls.safe_eval_literal(raw_exp, default=[])
        items: List[ExperienceItem] = []

        if not isinstance(parsed, list):
            return items

        for entry in parsed:
            if not isinstance(entry, dict):
                continue

            company_obj = entry["company"] if isinstance(entry.get("company"), dict) else {}
            company_name = (
                company_obj.get("name")
                or entry.get("company_name")
                or entry.get("companyName")
                or "Unknown Organization"
            )

            title_obj = entry.get("title")
            if isinstance(title_obj, dict):
                title = title_obj.get("name") or "Professional"
                role = title_obj.get("role")
                sub_role = title_obj.get("sub_role")
                levels = title_obj.get("levels") or []
            else:
                title = str(title_obj or entry.get("title") or "Professional")
                role = entry.get("role")
                sub_role = entry.get("sub_role")
                levels = entry.get("levels") or []

            location_str = None
            if (
                "location_names" in entry
                and isinstance(entry["location_names"], list)
                and entry["location_names"]
            ):
                location_str = entry["location_names"][0]
            elif isinstance(company_obj.get("location"), dict):
                location_str = company_obj["location"].get("name")
            elif entry.get("location"):
                location_str = str(entry["location"])

            # Clean website URL
            raw_website = company_obj.get("website") or entry.get("company_website")
            cleaned_website = cls.normalize_url(raw_website)

            item = ExperienceItem(
                companyName=str(company_name).strip(),
                companyId=str(company_obj.get("id") or entry.get("company_id") or "") or None,
                companyWebsite=cleaned_website,
                companySize=company_obj.get("size") or entry.get("company_size"),
                companyIndustry=company_obj.get("industry") or entry.get("company_industry"),
                title=str(title).strip(),
                role=role,
                subRole=sub_role,
                levels=levels if isinstance(levels, list) else [],
                startDate=entry.get("start_date") or entry.get("startDate"),
                endDate=entry.get("end_date") or entry.get("endDate"),
                isPrimary=bool(entry.get("is_primary", False)),
                location=location_str,
                summary=entry.get("summary"),
            )
            items.append(item)

        return items

    @classmethod
    def sanitize_education(cls, raw_edu: Any) -> List[EducationItem]:
        """Parse raw education list into typed EducationItem models with standardized degrees."""
        parsed = cls.safe_eval_literal(raw_edu, default=[])
        items: List[EducationItem] = []

        if not isinstance(parsed, list):
            return items

        for entry in parsed:
            if not isinstance(entry, dict):
                continue

            school_obj = entry["school"] if isinstance(entry.get("school"), dict) else {}
            school_name = (
                school_obj.get("name")
                or entry.get("school_name")
                or entry.get("schoolName")
                or "Unknown Institution"
            )

            raw_degrees = entry.get("degrees") or []
            if isinstance(raw_degrees, str):
                raw_degrees = [raw_degrees]

            # Standardize degrees
            standardized_degrees = []
            for deg in raw_degrees:
                if deg and isinstance(deg, str) and deg.strip():
                    standardized_degrees.append(cls.standardize_degree(deg))

            raw_majors = entry.get("majors") or []
            if isinstance(raw_majors, str):
                raw_majors = [raw_majors]
            majors = [m.strip().title() for m in raw_majors if isinstance(m, str) and m.strip()]

            raw_minors = entry.get("minors") or []
            if isinstance(raw_minors, str):
                raw_minors = [raw_minors]
            minors = [m.strip().title() for m in raw_minors if isinstance(m, str) and m.strip()]

            item = EducationItem(
                schoolName=str(school_name).strip(),
                degrees=standardized_degrees,
                majors=majors,
                minors=minors,
                startDate=entry.get("start_date") or entry.get("startDate"),
                endDate=entry.get("end_date") or entry.get("endDate"),
                gpa=str(entry.get("gpa")) if entry.get("gpa") is not None else None,
                summary=entry.get("summary"),
            )
            items.append(item)

        return items

    @classmethod
    def build_search_blob(cls, profile: CanonicalProfile) -> str:
        """
        Assemble comprehensive full-text search blob combining names, titles,
        companies, industries, locations, skills, summaries, and educational details.
        """
        parts = [
            profile.full_name,
            profile.first_name or "",
            profile.last_name or "",
            profile.primary_job_title or "",
            profile.primary_job_role or "",
            " ".join(profile.primary_job_levels),
            profile.primary_company_name or "",
            profile.primary_company_industry or "",
            profile.location.formatted or "",
            profile.location.locality or "",
            profile.location.region or "",
            profile.location.country or "",
            " ".join(profile.skills),
            " ".join(profile.skills_normalized),
            profile.summary or "",
        ]

        # Experience details
        for exp in profile.experiences:
            parts.append(exp.title)
            parts.append(exp.company_name)
            if exp.company_industry:
                parts.append(exp.company_industry)
            if exp.summary:
                parts.append(exp.summary)

        # Education details
        for edu in profile.education:
            parts.append(edu.school_name)
            parts.extend(edu.degrees)
            parts.extend(edu.majors)

        # Remove extra whitespace and format into unified blob
        cleaned_parts = [p.strip() for p in parts if p and p.strip()]
        return " ".join(cleaned_parts)

    @classmethod
    def _is_shifted_record(cls, raw: Dict[str, Any]) -> bool:
        """Fast pre-check to verify if a record has shifted columns before running heavy correction."""
        skills_str = str(raw.get("skills") or "")
        if (
            "{'school':" in skills_str
            or "{'company':" in skills_str
            or "{'address':" in skills_str
            or "{'network':" in skills_str
        ):
            return True

        skills_lower = skills_str.lower()
        if (
            "united states" in skills_lower
            or "district of columbia" in skills_lower
            or "canada" in skills_lower
        ):
            return True
        if any(
            st in skills_lower
            for st in [
                ", texas",
                ", california",
                ", new york",
                ", florida",
                ", ohio",
                ", utah",
                ", indiana",
                ", illinois",
                ", pennsylvania",
                ", missouri",
                ", georgia",
                ", michigan",
                ", virginia",
            ]
        ):
            return True

        salary_str = str(raw.get("inferred_salary") or raw.get("inferred_salary_range") or "")
        if salary_str.startswith("[") or salary_str.startswith("{"):
            return True

        title = str(raw.get("job_title") or "")
        company = str(raw.get("job_company_name") or "")
        if title == "[]" or company == "[]":
            return True

        fb_id = str(raw.get("facebook_id") or "").lower()
        if "instructor" in fb_id or "specialist" in fb_id or "manager" in fb_id:
            return True

        fb_user = str(raw.get("facebook_username") or "").lower()
        if "president" in fb_user:
            return True

        country = str(raw.get("location_country") or "")
        if ("000" in country or "k" in country.lower()) and any(c.isdigit() for c in country):
            return True

        loc = str(raw.get("location_locality") or "")
        if "{'school':" in loc or "{'company':" in loc or "{'address':" in loc:
            return True

        return False

    @classmethod
    def heal_shifted_record(cls, raw: Dict[str, Any]) -> Dict[str, Any]:
        """
        Detect and correct shifted CSV/TXT column mappings caused by irregular upstream exports
        (e.g., omitted empty fields, unescaped commas, or mismatched delimiter sequences).
        """
        if not cls._is_shifted_record(raw):
            return dict(raw)

        rec = dict(raw)

        # Pre-parse candidate literal structures ONLY for candidate shift keys
        candidate_shift_keys = (
            "skills",
            "interests",
            "location_locality",
            "regions",
            "location_names",
            "location_name",
            "inferred_salary",
            "inferred_salary_range",
            "location_last_updated",
            "location_metro",
            "countries",
            "linkedin_connections",
            "job_company_location_locality",
            "twitter_url",
            "summary",
            "phone_numbers",
        )
        all_parsed: Dict[str, Any] = {}
        for k in candidate_shift_keys:
            v = rec.get(k)
            if v is not None and v != "" and v != "None":
                if isinstance(v, (list, dict)):
                    all_parsed[k] = v
                elif isinstance(v, str):
                    s = v.strip()
                    if s.startswith("[") or s.startswith("{"):
                        all_parsed[k] = cls.safe_eval_literal(s, default=v)
                    else:
                        all_parsed[k] = v

        # 1. Detect Education objects erroneously placed in skills, interests, location_locality, or regions
        for k, v in list(all_parsed.items()):
            if isinstance(v, list) and v and isinstance(v[0], dict) and "school" in v[0]:
                rec["education"] = v
                if k in ("skills", "interests", "location_locality", "regions"):
                    rec[k] = None

        # 2. Detect Experience objects erroneously placed in interests, location_names, or location_name
        for k, v in list(all_parsed.items()):
            if isinstance(v, list) and v and isinstance(v[0], dict) and "company" in v[0]:
                rec["experience"] = v
                if k in ("interests", "location_names", "location_name"):
                    rec[k] = None

        # 3. Detect Email objects erroneously placed in inferred_salary, location_last_updated, or elsewhere
        for k, v in list(all_parsed.items()):
            if isinstance(v, list) and v and isinstance(v[0], dict) and "address" in v[0]:
                rec["emails"] = v
                if k in ("inferred_salary", "inferred_salary_range", "location_last_updated"):
                    rec["inferred_salary"] = None
                    rec["inferred_salary_range"] = None
                    rec[k] = None

        # 4. Detect Social profile lists placed in location_metro, location_names, countries
        for k, v in list(all_parsed.items()):
            if isinstance(v, list) and v and isinstance(v[0], dict) and "network" in v[0]:
                for soc in v:
                    net = soc.get("network")
                    if net == "linkedin":
                        rec["linkedin_url"] = soc.get("url") or rec.get("linkedin_url")
                        rec["linkedin_username"] = soc.get("username") or rec.get("linkedin_username")
                    elif net == "facebook":
                        rec["facebook_url"] = soc.get("url") or rec.get("facebook_url")
                        rec["facebook_username"] = soc.get("username") or rec.get("facebook_username")
                if k in ("location_metro", "location_names", "countries"):
                    rec[k] = None

        # 5. Detect Phone number lists (starting with + or digits) in shifted fields
        for k in ["linkedin_connections", "job_company_location_locality", "twitter_url", "inferred_salary"]:
            val = all_parsed.get(k)
            if isinstance(val, list) and val and isinstance(val[0], str):
                if any(c.isdigit() for c in val[0]):
                    rec["phone_numbers"] = val
                    rec[k] = None
            elif isinstance(val, str) and val.strip().startswith("+") and sum(c.isdigit() for c in val) >= 7:
                rec["phone_numbers"] = [val]
                rec[k] = None

        # 6. Check if skills contains location strings and swap with true skills
        skills_val = all_parsed.get("skills")
        loc_indicators = {
            "united states",
            "district of columbia",
            "north america",
            "europe",
            "south america",
            "asia",
            "africa",
            "australia",
            "unknown location",
            "afghanistan",
            "israel",
            "jordan",
            "canada",
            "united kingdom",
            "county",
            "california",
            "texas",
            "new york",
            "florida",
            "ohio",
            "utah",
            "indiana",
            "illinois",
            "pennsylvania",
            "missouri",
            "georgia",
            "michigan",
            "virginia",
            "amman",
            "boca raton",
            "jerusalem",
        }

        def is_valid_skills_list(items: Any) -> bool:
            if not isinstance(items, list) or not items:
                return False
            if not all(isinstance(x, str) for x in items):
                return False
            for x in items:
                xl = x.lower().strip()
                if not xl or len(xl) > 60:
                    return False
                if any(c.isdigit() for c in xl) or xl.startswith("+"):
                    return False
                if xl in loc_indicators:
                    return False
                if any(f", {loc}" in xl for loc in loc_indicators):
                    return False
            return True

        if isinstance(skills_val, list) and skills_val and isinstance(skills_val[0], str):
            has_location_skill = any(
                (
                    s.lower().strip() in loc_indicators
                    or any(f", {loc}" in s.lower() for loc in loc_indicators)
                )
                for s in skills_val
            )
            if has_location_skill:
                if not rec.get("location_names"):
                    rec["location_names"] = skills_val
                # Check candidate fields in priority order for the true skills
                for candidate in ["interests", "phone_numbers", "summary"]:
                    cand_val = all_parsed.get(candidate)
                    if is_valid_skills_list(cand_val):
                        rec["skills"] = cand_val
                        if rec.get(candidate) == cand_val:
                            rec[candidate] = None
                        break
                else:
                    rec["skills"] = None

        # 7. Detect true Skills lists in candidate shifted fields if skills is missing
        if not rec.get("skills"):
            for candidate_key in [
                "interests",
                "phone_numbers",
                "summary",
                "inferred_salary",
                "inferred_salary_range",
            ]:
                val = all_parsed.get(candidate_key)
                if is_valid_skills_list(val):
                    rec["skills"] = val
                    if rec.get(candidate_key) == val:
                        rec[candidate_key] = None
                    break

        # 8. Detect valid Salary ranges placed in location and company fields
        for k in [
            "location_country",
            "location_continent",
            "job_company_facebook_url",
            "job_company_linkedin_url",
            "location_region",
        ]:
            val = str(rec.get(k) or "").strip()
            min_v, max_v = cls.parse_salary_range(val)
            if min_v is not None or max_v is not None:
                rec["inferred_salary_range"] = val
                rec["inferred_salary"] = val
                rec[k] = None
                break

        # 8. Sanitize location_country if it contains numbers, dates, or brackets
        curr_country = str(rec.get("location_country") or "").strip()
        if (
            curr_country.replace(".", "").replace("-", "").isdigit()
            or curr_country in ("[]", "None", "{}")
            or cls.parse_salary_range(curr_country) != (None, None)
        ):
            rec["location_country"] = None

        # 9. Recover location strings from company location fields if primary location was shifted
        for k in ["job_company_location_geo", "job_company_founded", "job_company_location_street_address"]:
            val = str(rec.get(k) or "").strip()
            if (
                "united states" in val.lower()
                or "texas" in val.lower()
                or "colorado" in val.lower()
                or "north carolina" in val.lower()
            ):
                rec["location_formatted"] = val
                rec["location_name"] = val
                parts = [p.strip() for p in val.split(",")]
                if len(parts) >= 3:
                    rec["location_locality"] = parts[0]
                    rec["location_region"] = parts[1]
                    rec["location_country"] = parts[2]
                elif len(parts) == 2:
                    rec["location_locality"] = parts[0]
                    rec["location_region"] = parts[1]
                    rec["location_country"] = "United States"
                break

        # 10. Summary recovery from shifted location_continent or location_last_updated
        for k in ["location_continent", "job_company_location_name", "location_last_updated"]:
            val = str(rec.get(k) or "").strip()
            if len(val) > 30 and not val.startswith("{") and not val.startswith("["):
                rec["summary"] = val
                rec[k] = None
                break

        # 11. Heal job title, industry, and company name from shifted facebook and role fields
        fb_url = str(rec.get("facebook_url") or "").strip()
        fb_user = str(rec.get("facebook_username") or "").strip()
        fb_id = str(rec.get("facebook_id") or "").strip()
        curr_title = str(rec.get("job_title") or "").strip()
        curr_role = str(rec.get("job_title_role") or "").strip()
        curr_levels = str(rec.get("job_title_levels") or "").strip()

        if (
            fb_user
            and "president" in fb_user.lower()
            or "instructor" in fb_id.lower()
            or "specialist" in fb_id.lower()
            or "manager" in fb_id.lower()
        ):
            if "president" in fb_user.lower():
                rec["job_title"] = fb_user
                rec["job_company_name"] = curr_title.title() if curr_title and curr_title != "[]" else None
                rec["industry"] = fb_url
                rec["facebook_username"] = None
                rec["facebook_url"] = None
            elif fb_id:
                rec["job_title"] = fb_id
                rec["facebook_id"] = None
                if curr_role and curr_role != "[]" and not re.match(r"^\d{4}", curr_role):
                    rec["job_company_name"] = curr_role.title()
                elif curr_title and "-" in curr_title and curr_title != "[]":
                    rec["job_company_name"] = curr_title.replace("-", " ").title()
                elif curr_levels and curr_levels != "[]" and not re.match(r"^\d{4}", curr_levels):
                    rec["job_company_name"] = curr_levels.upper()
                if fb_user and not fb_user.isdigit() and len(fb_user) > 3:
                    rec["industry"] = fb_user
                    rec["facebook_username"] = None

        return rec

    @classmethod
    def sanitize_record(cls, raw: Dict[str, Any]) -> CanonicalProfile:
        """
        Transform a raw heterogeneous record dictionary into a validated CanonicalProfile model.

        Args:
            raw: Dictionary containing raw profile fields.

        Returns:
            CanonicalProfile instance.
        """
        raw = cls.heal_shifted_record(raw)

        # 1. Identity & Name
        first_name = (raw.get("first_name") or "").strip() or None
        last_name = (raw.get("last_name") or "").strip() or None
        full_name = (raw.get("full_name") or "").strip()

        # Reject duplicate header artifacts embedded in concatenated files
        raw_id_str = str(raw.get("id") or raw.get("linkedin_id") or "").strip().lower()
        if full_name.lower() in ("full_name", "first_name") or raw_id_str in ("id", "linkedin_id"):
            raise ValueError("Row is a CSV header artifact, skipping.")

        if not full_name:
            if first_name or last_name:
                full_name = f"{first_name or ''} {last_name or ''}".strip()
            else:
                full_name = "Anonymous Profile"

        profile_id = str(
            raw.get("id") or raw.get("linkedin_id") or raw.get("linkedin_username") or ""
        ).strip() or str(uuid.uuid4())

        # 2. Location
        formatted_loc = (
            raw.get("location_name")
            or raw.get("location_formatted")
            or raw.get("location")
            or "Unknown Location"
        )
        if isinstance(formatted_loc, dict):
            formatted_loc = formatted_loc.get("name") or formatted_loc.get("formatted") or "Unknown Location"

        geo_str = raw.get("location_geo")
        coords = cls.parse_coordinates(geo_str)

        locality = (raw.get("location_locality") or "").strip() or None
        region = (raw.get("location_region") or "").strip() or None
        country = (raw.get("location_country") or "").strip() or None
        continent = (raw.get("location_continent") or "").strip() or None

        location_info = LocationInfo(
            formatted=str(formatted_loc).strip(),
            locality=locality.title() if locality else None,
            metro=(raw.get("location_metro") or "").strip().title() or None,
            region=region.title() if region else None,
            country=country.title() if country else None,
            continent=continent.title() if continent else None,
            coordinates=coords,
        )

        # 3. Contacts & Socials
        emails, primary_email = cls.sanitize_emails(raw.get("emails"))
        phone_numbers_raw = cls.safe_eval_literal(raw.get("phone_numbers"), default=[])
        phone_numbers = (
            [
                str(p).strip()
                for p in phone_numbers_raw
                if str(p).strip()
                and sum(c.isdigit() for c in str(p)) >= 6
                and not str(p).strip().startswith("{")
                and not str(p).strip().startswith("[")
            ]
            if isinstance(phone_numbers_raw, list)
            else []
        )
        social_profiles = cls.sanitize_social_profiles(raw)

        # 4. Experiences & Education
        experiences = cls.sanitize_experiences(raw.get("experience"))
        education = cls.sanitize_education(raw.get("education"))

        # 5. Inferred Stats
        raw_years_exp = raw.get("inferred_years_experience")
        years_exp_val: Optional[float] = None
        if raw_years_exp is not None and str(raw_years_exp).strip():
            try:
                years_exp_val = float(str(raw_years_exp).strip())
            except ValueError:
                years_exp_val = None

        # Compute experience years if missing
        years_exp_val = cls.compute_experience_years(years_exp_val, experiences)

        salary_range = raw.get("inferred_salary") or raw.get("inferred_salary_range")
        if salary_range:
            salary_str = str(salary_range).strip()
            if salary_str.startswith("[") or salary_str.startswith("{") or salary_str in ("[]", "None", "{}"):
                salary_range = None
            else:
                salary_range = salary_str
        else:
            salary_range = None

        salary_min, salary_max = cls.parse_salary_range(salary_range)
        if salary_min is None and salary_max is None:
            salary_range = None

        # Connections
        conns = raw.get("linkedin_connections")
        conns_val: Optional[float] = None
        if conns is not None and str(conns).strip():
            try:
                conns_val = float(str(conns).strip())
            except ValueError:
                conns_val = None

        # 6. Skills & Lists (Ensure ONLY clean strings, never dict or list string representations)
        skills_raw = cls.safe_eval_literal(raw.get("skills"), default=[])
        skills_list = (
            [
                str(s).strip().strip("'\"")
                for s in skills_raw
                if isinstance(s, str)
                and str(s).strip().strip("'\"")
                and not str(s).strip().startswith("{")
                and not str(s).strip().startswith("[")
                and not str(s).strip().startswith("+")
                and not str(s).strip().replace("-", "").isdigit()
                and len(str(s).strip().strip("'\"")) < 60
            ]
            if isinstance(skills_raw, list)
            else []
        )
        skills_norm = cls.normalize_skills(skills_list)

        interests_raw = cls.safe_eval_literal(raw.get("interests"), default=[])
        interests_list = (
            [
                str(i).strip()
                for i in interests_raw
                if isinstance(i, str)
                and str(i).strip()
                and not str(i).strip().startswith("{")
                and not str(i).strip().startswith("[")
            ]
            if isinstance(interests_raw, list)
            else []
        )

        languages_raw = cls.safe_eval_literal(raw.get("languages"), default=[])
        languages_list = (
            [
                str(language).strip()
                for language in languages_raw
                if str(language).strip() and not str(language).strip().startswith("{")
            ]
            if isinstance(languages_raw, list)
            else []
        )

        certifications_raw = cls.safe_eval_literal(raw.get("certifications"), default=[])
        certifications_list = (
            [
                str(c).strip()
                for c in certifications_raw
                if str(c).strip() and not str(c).strip().startswith("{")
            ]
            if isinstance(certifications_raw, list)
            else []
        )

        job_levels_raw = cls.safe_eval_literal(raw.get("job_title_levels"), default=[])
        job_levels_list = (
            [
                str(lvl).strip()
                for lvl in job_levels_raw
                if str(lvl).strip() and not str(lvl).strip().startswith("{")
            ]
            if isinstance(job_levels_raw, list)
            else []
        )

        clean_job_title = raw.get("job_title") or raw.get("primary_job_title")
        if clean_job_title in ("[]", "None", "{}"):
            clean_job_title = None

        clean_company_name = raw.get("job_company_name") or raw.get("primary_company_name")
        if clean_company_name in ("[]", "None", "{}"):
            clean_company_name = None

        # Fallback to latest experience if title or company is missing or default
        if (not clean_job_title or clean_job_title.lower() == "professional") and experiences:
            clean_job_title = experiences[0].title
        if (not clean_company_name or clean_company_name.lower() == "unknown organization") and experiences:
            clean_company_name = experiences[0].company_name

        raw_summary = raw.get("summary")
        if raw_summary and (
            str(raw_summary).strip().startswith("{") or str(raw_summary).strip().startswith("[")
        ):
            summary_val = None
        else:
            summary_val = raw_summary

        # Initialize CanonicalProfile
        profile = CanonicalProfile(
            id=profile_id,
            fullName=full_name,
            firstName=first_name,
            lastName=last_name,
            gender=raw.get("gender"),
            linkedinUrl=cls.normalize_url(raw.get("linkedin_url"), "linkedin.com/in"),
            linkedinUsername=raw.get("linkedin_username"),
            linkedinConnections=conns_val,
            socialProfiles=social_profiles,
            emails=emails,
            primaryEmail=primary_email,
            phoneNumbers=phone_numbers,
            primaryJobTitle=clean_job_title,
            primaryJobRole=raw.get("job_title_role") or raw.get("primary_job_role"),
            primaryJobLevels=job_levels_list,
            primaryCompanyName=clean_company_name,
            primaryCompanyIndustry=raw.get("job_company_industry") or raw.get("industry"),
            primaryCompanySize=raw.get("job_company_size") or raw.get("primary_company_size"),
            inferredYearsExperience=years_exp_val,
            inferredSalaryRange=salary_range,
            salaryMin=salary_min,
            salaryMax=salary_max,
            skills=skills_norm,
            skillsNormalized=skills_norm,
            interests=interests_list,
            summary=summary_val,
            experiences=experiences,
            education=education,
            languages=languages_list,
            certifications=certifications_list,
            location=location_info,
            searchBlob=None,
            lastUpdated=raw.get("location_last_updated"),
        )

        # Construct full-text search blob
        profile.search_blob = cls.build_search_blob(profile)

        return profile

    @classmethod
    def sanitize_records(cls, raw_records: List[Dict[str, Any]]) -> List[CanonicalProfile]:
        """Batch sanitize multiple raw record dictionaries."""
        sanitized = []
        for raw in raw_records:
            try:
                sanitized.append(cls.sanitize_record(raw))
            except Exception:
                logger.error("Failed to sanitize record")
        return sanitized

    @classmethod
    def sanitize_profiles(cls, raw_records: List[Dict[str, Any]]) -> List[CanonicalProfile]:
        """Alias for sanitize_records."""
        return cls.sanitize_records(raw_records)
