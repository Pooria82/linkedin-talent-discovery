"""
Unit and integration tests for SQLite FTS5 relational search fallback engine.

Verifies schema creation, bulk relational and FTS5 indexing, dynamic parameterized
WHERE clause filtering, BM25 ranking, multi-field highlighting, and dynamic facets.
"""

import sqlite3
import time
from typing import List

import pytest

from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import (
    CanonicalProfile,
    EducationItem,
    ExperienceItem,
    LocationCoordinates,
    LocationInfo,
)
from app.services.search.sqlite import SqliteSearchService


@pytest.fixture
def sqlite_conn():
    """Create an isolated in-memory SQLite database connection with FTS5 support."""
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    yield conn
    conn.close()


@pytest.fixture
def sqlite_service(sqlite_conn) -> SqliteSearchService:
    """Instantiate SqliteSearchService bound to the in-memory connection."""
    service = SqliteSearchService(connection=sqlite_conn)
    service.create_index_if_not_exists()
    return service


@pytest.fixture
def sample_profiles() -> List[CanonicalProfile]:
    """Provide a diverse set of canonical profiles for testing search and filters."""
    p1 = CanonicalProfile(
        id="p-101",
        fullName="Alan Turing",
        firstName="Alan",
        lastName="Turing",
        gender="male",
        primaryJobTitle="Lead Cryptanalyst",
        primaryJobLevels=["Senior", "Lead"],
        primaryCompanyName="Government Code and Cypher School",
        primaryCompanyIndustry="Intelligence & Security",
        location=LocationInfo(
            formatted="Bletchley Park, Milton Keynes, United Kingdom",
            country="United Kingdom",
            locality="Milton Keynes",
            coordinates=LocationCoordinates(lat=51.99, lon=-0.74),
        ),
        skills=["cryptography", "mathematics", "logic", "algorithms"],
        inferredYearsExperience=14.0,
        inferredSalaryRange="120,000-160,000",
        salaryMin=120000.0,
        salaryMax=160000.0,
        summary="Pioneered modern computer science and broke the Enigma code.",
        experiences=[
            ExperienceItem(
                title="Cryptanalyst",
                company_name="Bletchley Park",
                start_date="1939-09",
                end_date="1945-05",
                is_primary=False,
                summary="Developed the Bombe machine to decipher German military messages.",
            )
        ],
        education=[
            EducationItem(
                school_name="University of Cambridge",
                degrees=["PhD"],
                majors=["Mathematics"],
                summary="King's College fellow.",
            )
        ],
    )

    p2 = CanonicalProfile(
        id="p-102",
        fullName="Ada Lovelace",
        firstName="Ada",
        lastName="Lovelace",
        gender="female",
        primaryJobTitle="Senior Algorithm Engineer",
        primaryJobLevels=["Senior"],
        primaryCompanyName="Babbage Computing Systems",
        primaryCompanyIndustry="Computer Hardware",
        location=LocationInfo(
            formatted="London, England, United Kingdom",
            country="United Kingdom",
            locality="London",
            coordinates=LocationCoordinates(lat=51.50, lon=-0.12),
        ),
        skills=["algorithms", "mathematics", "python", "analytical engine"],
        inferredYearsExperience=8.0,
        inferredSalaryRange="100,000-140,000",
        salaryMin=100000.0,
        salaryMax=140000.0,
        summary="Authored the first published computer program for the Analytical Engine.",
        experiences=[
            ExperienceItem(
                title="Mathematical Collaborator",
                company_name="Charles Babbage Lab",
                start_date="1842-01",
                end_date="1843-12",
                is_primary=False,
                summary="Translated and annotated Luigi Menabrea's paper on the Analytical Engine.",
            )
        ],
        education=[
            EducationItem(
                school_name="Private Tuition",
                degrees=["Honorary Degree"],
                majors=["Mathematics and Astronomy"],
            )
        ],
    )

    p3 = CanonicalProfile(
        id="p-103",
        fullName="Grace Hopper",
        firstName="Grace",
        lastName="Hopper",
        gender="female",
        primaryJobTitle="Chief Software Architect",
        primaryJobLevels=["Executive", "Lead"],
        primaryCompanyName="US Navy",
        primaryCompanyIndustry="Military & Defense",
        location=LocationInfo(
            formatted="Arlington, Virginia, United States",
            country="United States",
            locality="Arlington",
            coordinates=LocationCoordinates(lat=38.89, lon=-77.08),
        ),
        skills=["compilers", "cobol", "systems architecture", "python"],
        inferredYearsExperience=30.0,
        inferredSalaryRange="180,000-240,000",
        salaryMin=180000.0,
        salaryMax=240000.0,
        summary="Invented the first compiler for a computer programming language and pioneered COBOL.",
        experiences=[
            ExperienceItem(
                title="Director",
                company_name="Navy Programming Languages Group",
                start_date="1967-01",
                end_date="1977-12",
                is_primary=False,
                summary="Standardized high-level programming languages.",
            )
        ],
        education=[
            EducationItem(
                school_name="Yale University",
                degrees=["PhD"],
                majors=["Mathematics"],
            )
        ],
    )

    return [p1, p2, p3]


class TestSqliteSchemaInitialization:
    """Validate SQLite tables, indexes, pragmas, and health check."""

    def test_health_check_returns_true(self, sqlite_service: SqliteSearchService):
        assert sqlite_service.is_healthy() is True

    def test_tables_and_fts_virtual_table_created(
        self, sqlite_service: SqliteSearchService, sqlite_conn: sqlite3.Connection
    ):
        cursor = sqlite_conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
        tables = {row[0] for row in cursor.fetchall()}

        assert "profiles" in tables
        assert "experiences" in tables
        assert "education" in tables
        assert "profiles_fts" in tables

    def test_indexes_exist(self, sqlite_service: SqliteSearchService, sqlite_conn: sqlite3.Connection):
        cursor = sqlite_conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='index';")
        indexes = {row[0] for row in cursor.fetchall()}

        assert "idx_profiles_industry" in indexes
        assert "idx_profiles_country" in indexes
        assert "idx_profiles_salary_min" in indexes
        assert "idx_experiences_profile_id" in indexes
        assert "idx_education_profile_id" in indexes


class TestSqliteIndexing:
    """Validate bulk relational insertion and FTS5 synchronization."""

    def test_bulk_index_success(
        self,
        sqlite_service: SqliteSearchService,
        sample_profiles: List[CanonicalProfile],
        sqlite_conn: sqlite3.Connection,
    ):
        success, failed = sqlite_service.index_profiles(sample_profiles)
        assert success == 3
        assert failed == 0

        cursor = sqlite_conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM profiles;")
        assert cursor.fetchone()[0] == 3

        cursor.execute("SELECT COUNT(*) FROM experiences;")
        assert cursor.fetchone()[0] == 3

        cursor.execute("SELECT COUNT(*) FROM education;")
        assert cursor.fetchone()[0] == 3

        cursor.execute("SELECT COUNT(*) FROM profiles_fts;")
        assert cursor.fetchone()[0] == 3

    def test_empty_profiles_indexing(self, sqlite_service: SqliteSearchService):
        success, failed = sqlite_service.index_profiles([])
        assert success == 0
        assert failed == 0


class TestSqliteFullTextSearch:
    """Validate FTS5 full-text queries, BM25 scoring, and highlighting."""

    @pytest.fixture(autouse=True)
    def setup_data(self, sqlite_service: SqliteSearchService, sample_profiles: List[CanonicalProfile]):
        sqlite_service.index_profiles(sample_profiles)

    def test_search_by_name(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(query="Alan", limit=10)
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Alan Turing"
        assert resp.meta.engine == "database"
        assert resp.data[0].highlights is not None
        assert "full_name" in resp.data[0].highlights
        assert "<mark>Alan</mark>" in resp.data[0].highlights["full_name"][0]

    def test_search_by_job_title(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(query="Algorithm Engineer", limit=10)
        assert resp.pagination.total_items >= 1
        assert any(p.full_name == "Ada Lovelace" for p in resp.data)

    def test_search_by_experience_summary(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(query="Enigma Bombe", limit=10)
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Alan Turing"

    def test_search_by_education_school(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(query="Yale University", limit=10)
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Grace Hopper"

    def test_empty_query_matches_all_profiles(self, sqlite_service: SqliteSearchService):
        resp_empty = sqlite_service.search(query="", limit=10)
        assert resp_empty.pagination.total_items == 3

        resp_star = sqlite_service.search(query="*", limit=10)
        assert resp_star.pagination.total_items == 3


class TestSqliteFilters:
    """Validate dynamic parameterized WHERE clauses."""

    @pytest.fixture(autouse=True)
    def setup_data(self, sqlite_service: SqliteSearchService, sample_profiles: List[CanonicalProfile]):
        sqlite_service.index_profiles(sample_profiles)

    def test_filter_by_industry(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"industry": "Computer Hardware"})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Ada Lovelace"

    def test_filter_by_country(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"country": "United States"})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Grace Hopper"

    def test_filter_by_gender(self, sqlite_service: SqliteSearchService):
        resp_f = sqlite_service.search(filters={"gender": "female"})
        assert resp_f.pagination.total_items == 2
        names = {p.full_name for p in resp_f.data}
        assert names == {"Ada Lovelace", "Grace Hopper"}

    def test_filter_by_single_skill(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"skills": "compilers"})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Grace Hopper"

    def test_filter_by_multiple_skills(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"skills": ["algorithms", "mathematics"]})
        assert resp.pagination.total_items == 2
        names = {p.full_name for p in resp.data}
        assert names == {"Alan Turing", "Ada Lovelace"}

    def test_filter_by_salary_range(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"salary_min": 150000})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Grace Hopper"

    def test_filter_by_years_experience(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(filters={"years_experience_min": 10, "years_experience_max": 20})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Alan Turing"

    def test_filter_by_primary_job_title(self, sqlite_service: SqliteSearchService):
        # Alan Turing has primaryJobTitle "Lead Cryptanalyst"
        resp = sqlite_service.search(filters={"job_title": "Lead Cryptanalyst"})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Alan Turing"

    def test_filter_by_primary_company(self, sqlite_service: SqliteSearchService):
        # Ada Lovelace has primaryCompanyName "Babbage Computing Systems"
        resp = sqlite_service.search(filters={"company": "Babbage Computing Systems"})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Ada Lovelace"

    def test_filter_by_geo_distance_bounding_box(self, sqlite_service: SqliteSearchService):
        # Query near London (lat 51.50, lon -0.12) with 30km radius
        resp = sqlite_service.search(filters={"lat": 51.50, "lon": -0.12, "radius_km": 30})
        assert resp.pagination.total_items == 1
        assert resp.data[0].full_name == "Ada Lovelace"


class TestSqliteSortingAndPagination:
    """Validate sort ordering and pagination metadata."""

    @pytest.fixture(autouse=True)
    def setup_data(self, sqlite_service: SqliteSearchService, sample_profiles: List[CanonicalProfile]):
        sqlite_service.index_profiles(sample_profiles)

    def test_sort_by_experience(self, sqlite_service: SqliteSearchService):
        resp_desc = sqlite_service.search(sort_by="experience", sort_order="desc")
        assert resp_desc.data[0].full_name == "Grace Hopper"  # 30 years
        assert resp_desc.data[2].full_name == "Ada Lovelace"  # 8 years

        resp_asc = sqlite_service.search(sort_by="experience", sort_order="asc")
        assert resp_asc.data[0].full_name == "Ada Lovelace"

    def test_sort_by_salary(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(sort_by="salary", sort_order="desc")
        assert resp.data[0].full_name == "Grace Hopper"  # 240,000

    def test_sort_by_name(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(sort_by="name", sort_order="asc")
        assert resp.data[0].full_name == "Ada Lovelace"
        assert resp.data[1].full_name == "Alan Turing"
        assert resp.data[2].full_name == "Grace Hopper"

    def test_pagination_pages(self, sqlite_service: SqliteSearchService):
        resp_p1 = sqlite_service.search(page=1, limit=2)
        assert len(resp_p1.data) == 2
        assert resp_p1.pagination.total_items == 3
        assert resp_p1.pagination.total_pages == 2
        assert resp_p1.pagination.has_next_page is True
        assert resp_p1.pagination.has_prev_page is False

        resp_p2 = sqlite_service.search(page=2, limit=2)
        assert len(resp_p2.data) == 1
        assert resp_p2.pagination.has_next_page is False
        assert resp_p2.pagination.has_prev_page is True


class TestSqliteFacetsAndAutocomplete:
    """Validate dynamic SQL aggregations and prefix autocomplete."""

    @pytest.fixture(autouse=True)
    def setup_data(self, sqlite_service: SqliteSearchService, sample_profiles: List[CanonicalProfile]):
        sqlite_service.index_profiles(sample_profiles)

    def test_inline_facets_in_search(self, sqlite_service: SqliteSearchService):
        resp = sqlite_service.search(query="python", include_facets=True)
        assert resp.facets is not None
        assert len(resp.facets.skills) >= 1
        assert any(b.key == "python" for b in resp.facets.skills)
        assert len(resp.facets.countries) >= 1
        assert len(resp.facets.industries) >= 1

    def test_standalone_get_facets(self, sqlite_service: SqliteSearchService):
        # Disjunctive faceting preserves alternative options in the same dimension
        facets_resp = sqlite_service.get_facets(filters={"country": "United Kingdom"})
        facets = facets_resp.facets
        uk_bucket = next((b for b in facets.countries if b.key == "United Kingdom"), None)
        assert uk_bucket is not None
        assert uk_bucket.count == 2
        # Alternative country options ARE visible with disjunctive faceting
        assert any(b.key == "United States" for b in facets.countries)
        # Cross-dimension facets reflect the active country filter
        assert len(facets.industries) >= 1

    def test_autocomplete_people(self, sqlite_service: SqliteSearchService):
        suggestions = sqlite_service.autocomplete("Ada", limit=5)
        assert len(suggestions) >= 1
        match = next(s for s in suggestions if s["text"] == "Ada Lovelace")
        assert match["category"] == "People"

    def test_autocomplete_job_titles(self, sqlite_service: SqliteSearchService):
        suggestions = sqlite_service.autocomplete("Chief", limit=5)
        assert len(suggestions) >= 1
        assert any(s["category"] == "Job Titles" for s in suggestions)

    def test_autocomplete_skills(self, sqlite_service: SqliteSearchService):
        suggestions = sqlite_service.autocomplete("crypto", limit=5)
        assert len(suggestions) >= 1
        match = next(s for s in suggestions if s["text"] == "cryptography")
        assert match["category"] == "Skills"


class TestSqliteFull300IngestionAndSearch:
    """Integration benchmark testing 300 raw dataset records in SQLite FTS5."""

    def test_index_and_query_full_300_dataset(self, sqlite_service: SqliteSearchService, synthetic_file):
        raw_dataset_path = synthetic_file

        # 1. Parse and sanitize all 300 records
        raw_records, _ = MultiFormatParser().parse(raw_dataset_path)
        canonical_profiles = []
        for idx, r in enumerate(raw_records):
            if "id" not in r and "linkedin_id" not in r:
                r["id"] = f"p-{idx}"
            canonical_profiles.append(ProfileSanitizer.sanitize_record(r))
        assert len(canonical_profiles) >= 295

        # 2. Index into SQLite FTS5
        start_index = time.perf_counter()
        success, failed = sqlite_service.index_profiles(canonical_profiles)
        index_duration = time.perf_counter() - start_index

        assert success == len(canonical_profiles)
        assert failed == 0
        # Bulk indexing ~300 records should be well under 2 seconds
        assert index_duration < 2.0

        # 3. Query performance verification (< 50ms)
        start_search = time.perf_counter()
        search_res = sqlite_service.search(query="engineer", limit=20, include_facets=True)
        search_duration_ms = (time.perf_counter() - start_search) * 1000.0

        assert search_res.pagination.total_items > 0
        assert search_res.facets is not None
        assert len(search_res.facets.industries) > 0
        assert search_duration_ms < 50.0  # High performance requirement


@pytest.mark.parametrize(
    "query",
    [
        "C++",
        "Node.js",
        "python -",
        "react ...",
        "python + . # _",
        "AND OR NOT",
        '"python"',
        "\u65e5\u672c\u8a9e",
        "cafe\u0301",
        "\U0001f680 python",
    ],
)
def test_literal_fts_terms(sqlite_service, query):
    profiles = [
        CanonicalProfile(
            id="demo-test",
            fullName="Fixture One",
            location=LocationInfo(formatted="West"),
            skills=["c++", "node.js", "python", "react", "and or not", "\u65e5\u672c\u8a9e", "caf\u00e9"],
        ),
        CanonicalProfile(
            id="demo-other", fullName="Fixture Two", location=LocationInfo(formatted="East"), skills=["ruby"]
        ),
    ]
    assert sqlite_service.index_profiles(profiles) == (2, 0)
    result = sqlite_service.search(query=query)
    assert [row.id for row in result.data] == ["demo-test"]
