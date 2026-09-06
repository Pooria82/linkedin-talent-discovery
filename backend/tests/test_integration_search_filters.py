"""
Integration test suite for Multi-Filter Queries and Fuzzy/Prefix Search Scenarios.

Validates:
- Multi-filter combinations: conjunctive skills (AND logic), job title, company,
  industry, country, experience range, and salary range evaluated simultaneously.
- Conflicting filter scenarios (returning zero results gracefully).
- Filter case-insensitivity and whitespace trimming.
- Multi-dimensional sorting (experience, salary, name, relevance) with active filters.
- FTS5 prefix expansion and partial term matching.
- Search queries matching disparate fields (name, title, skills, summary, experience, education).
- Special characters, programming languages (C++, .NET, Node.js), and punctuation in queries.
- FTS syntax safety (queries with AND, OR, NOT, NEAR, quotes, colons, parentheses without crashes).
- Highlight tag verification (<mark class="highlight">).
- Dynamic facet calculations under multi-filter state.
"""

import sqlite3
from typing import List

import pytest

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
    """Create isolated in-memory SQLite connection."""
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    yield conn
    conn.close()


@pytest.fixture
def search_service(sqlite_conn) -> SqliteSearchService:
    """Instantiate SqliteSearchService bound to in-memory DB."""
    service = SqliteSearchService(connection=sqlite_conn)
    service.create_index_if_not_exists()
    return service


@pytest.fixture
def populated_service(search_service: SqliteSearchService) -> SqliteSearchService:
    """Populate search service with a realistic benchmark candidate dataset."""
    profiles = [
        CanonicalProfile(
            id="cand-001",
            fullName="Sarah Connor",
            firstName="Sarah",
            lastName="Connor",
            gender="female",
            primaryJobTitle="Principal Security Architect",
            primaryJobLevels=["Principal", "Lead"],
            primaryCompanyName="Cyberdyne Defense Systems",
            primaryCompanyIndustry="Cybersecurity & Defense",
            location=LocationInfo(
                formatted="Los Angeles, California, United States",
                locality="Los Angeles",
                region="California",
                country="United States",
                coordinates=LocationCoordinates(lat=34.05, lon=-118.24),
            ),
            skills=["python", "kubernetes", "cryptography", "c++", "threat modeling"],
            inferredYearsExperience=15.0,
            inferredSalaryRange="180,000-220,000",
            salaryMin=180000.0,
            salaryMax=220000.0,
            summary="Seasoned security executive specializing in adversarial defense and AI safety.",
            experiences=[
                ExperienceItem(
                    title="Chief Information Security Architect",
                    company_name="Cyberdyne Defense Systems",
                    summary="Led security operations and zero-trust implementation across multi-cloud infrastructure.",
                    is_primary=True,
                )
            ],
            education=[
                EducationItem(
                    school_name="Stanford University",
                    degrees=["Master of Science"],
                    majors=["Computer Science"],
                )
            ],
        ),
        CanonicalProfile(
            id="cand-002",
            fullName="John Connor",
            firstName="John",
            lastName="Connor",
            gender="male",
            primaryJobTitle="Senior DevOps Engineer",
            primaryJobLevels=["Senior"],
            primaryCompanyName="Cyberdyne Defense Systems",
            primaryCompanyIndustry="Cybersecurity & Defense",
            location=LocationInfo(
                formatted="Austin, Texas, United States",
                locality="Austin",
                region="Texas",
                country="United States",
            ),
            skills=["python", "docker", "kubernetes", "ci/cd", "terraform"],
            inferredYearsExperience=8.0,
            inferredSalaryRange="130,000-160,000",
            salaryMin=130000.0,
            salaryMax=160000.0,
            summary="Cloud infrastructure expert specializing in Kubernetes and resilient deployments.",
            experiences=[
                ExperienceItem(
                    title="Senior DevOps Engineer",
                    company_name="Cyberdyne Defense Systems",
                    summary="Maintained Kubernetes clusters and automated container delivery pipelines.",
                    is_primary=True,
                )
            ],
            education=[
                EducationItem(
                    school_name="University of Texas at Austin",
                    degrees=["Bachelor of Science"],
                    majors=["Software Engineering"],
                )
            ],
        ),
        CanonicalProfile(
            id="cand-003",
            fullName="Ada Lovelace",
            firstName="Ada",
            lastName="Lovelace",
            gender="female",
            primaryJobTitle="Staff Machine Learning Engineer",
            primaryJobLevels=["Staff", "Lead"],
            primaryCompanyName="Babbage Computing Labs",
            primaryCompanyIndustry="Artificial Intelligence",
            location=LocationInfo(
                formatted="London, England, United Kingdom",
                locality="London",
                region="England",
                country="United Kingdom",
            ),
            skills=["python", "pytorch", "algorithms", "mathematics", "machine learning"],
            inferredYearsExperience=12.0,
            inferredSalaryRange="160,000-200,000",
            salaryMin=160000.0,
            salaryMax=200000.0,
            summary="Pioneer in symbolic computation, neural network design, and algorithm optimization.",
            experiences=[
                ExperienceItem(
                    title="Staff Machine Learning Engineer",
                    company_name="Babbage Computing Labs",
                    summary="Designed foundational algorithmic models and matrix multiplication engines.",
                    is_primary=True,
                )
            ],
            education=[
                EducationItem(
                    school_name="University of Cambridge",
                    degrees=["PhD"],
                    majors=["Mathematics"],
                )
            ],
        ),
        CanonicalProfile(
            id="cand-004",
            fullName="Alan Turing",
            firstName="Alan",
            lastName="Turing",
            gender="male",
            primaryJobTitle="Director of Cryptographic Research",
            primaryJobLevels=["Director", "Executive"],
            primaryCompanyName="Bletchley Research Institute",
            primaryCompanyIndustry="Intelligence & Research",
            location=LocationInfo(
                formatted="Milton Keynes, Buckinghamshire, United Kingdom",
                locality="Milton Keynes",
                region="Buckinghamshire",
                country="United Kingdom",
            ),
            skills=["cryptography", "algorithms", "c++", "logic", "python"],
            inferredYearsExperience=18.0,
            inferredSalaryRange="200,000-250,000",
            salaryMin=200000.0,
            salaryMax=250000.0,
            summary="Theoretical computer scientist with breakthrough work in codebreaking and computability.",
            experiences=[
                ExperienceItem(
                    title="Director of Cryptographic Research",
                    company_name="Bletchley Research Institute",
                    summary="Engineered electro-mechanical deciphering systems and cryptographic protocols.",
                    is_primary=True,
                )
            ],
            education=[
                EducationItem(
                    school_name="King's College, Cambridge",
                    degrees=["Doctor of Philosophy"],
                    majors=["Mathematical Logic"],
                )
            ],
        ),
        CanonicalProfile(
            id="cand-005",
            fullName="Grace Hopper",
            firstName="Grace",
            lastName="Hopper",
            gender="female",
            primaryJobTitle="Senior Systems Software Engineer",
            primaryJobLevels=["Senior"],
            primaryCompanyName="Naval Computing Labs",
            primaryCompanyIndustry="Government & Defense",
            location=LocationInfo(
                formatted="Arlington, Virginia, United States",
                locality="Arlington",
                region="Virginia",
                country="United States",
            ),
            skills=["compilers", "c++", "systems programming", "architecture", "node.js"],
            inferredYearsExperience=22.0,
            inferredSalaryRange="170,000-210,000",
            salaryMin=170000.0,
            salaryMax=210000.0,
            summary="Creator of the first compiler and pioneer in high-level programming languages.",
            experiences=[
                ExperienceItem(
                    title="Lead Systems Architect",
                    company_name="Naval Computing Labs",
                    summary="Developed compiler architectures and standardized computer languages.",
                    is_primary=True,
                )
            ],
            education=[
                EducationItem(
                    school_name="Yale University",
                    degrees=["PhD"],
                    majors=["Mathematics"],
                )
            ],
        ),
    ]
    search_service.index_profiles(profiles)
    return search_service


# ==============================================================================
# 1. Multi-Filter Integration Tests
# ==============================================================================

class TestMultiFilterScenarios:
    def test_multi_filter_simultaneous_dimensions(self, populated_service: SqliteSearchService):
        """Verify candidate matching when 5 dimensions are filtered simultaneously."""
        filters = {
            "skills": ["python", "kubernetes"],
            "country": "United States",
            "industry": "Cybersecurity & Defense",
            "min_experience": 10.0,
            "salary_min": 150000.0,
        }
        res = populated_service.search(query=None, filters=filters, limit=10)
        assert res.pagination.total_items == 1
        assert res.data[0].full_name == "Sarah Connor"

    def test_multi_skills_conjunctive_and_logic(self, populated_service: SqliteSearchService):
        """Conjunctive skills: candidate must possess ALL selected skills."""
        # Both Sarah and John have python + kubernetes
        res_both = populated_service.search(query=None, filters={"skills": ["python", "kubernetes"]})
        assert res.pagination.total_items if 'res' in locals() else res_both.pagination.total_items == 2
        names = {p.full_name for p in res_both.data}
        assert names == {"Sarah Connor", "John Connor"}

        # Only Sarah has python + kubernetes + cryptography
        res_three = populated_service.search(
            query=None, filters={"skills": ["python", "kubernetes", "cryptography"]}
        )
        assert res_three.pagination.total_items == 1
        assert res_three.data[0].full_name == "Sarah Connor"

    def test_filter_case_insensitivity_and_whitespace(self, populated_service: SqliteSearchService):
        """Verify filters are case-insensitive and tolerate surrounding whitespace."""
        filters = {
            "skills": ["  PYTHON  ", "  KUBERNETES "],
            "country": "  united states ",
            "industry": "  cybersecurity & defense  ",
        }
        res = populated_service.search(query=None, filters=filters)
        assert res.pagination.total_items == 2

    def test_conflicting_filters_return_zero_results_gracefully(self, populated_service: SqliteSearchService):
        """Mutually exclusive filters should return 0 results without errors."""
        filters = {
            "country": "United States",
            "company": "Babbage Computing Labs",  # Babbage is in the UK
        }
        res = populated_service.search(query=None, filters=filters)
        assert res.pagination.total_items == 0
        assert len(res.data) == 0

    def test_experience_range_boundary_filtering(self, populated_service: SqliteSearchService):
        """Verify min and max experience boundaries."""
        # 8 to 14 years: John (8) and Ada (12)
        res = populated_service.search(
            query=None, filters={"min_experience": 8.0, "max_experience": 14.0}
        )
        assert res.pagination.total_items == 2
        names = {p.full_name for p in res.data}
        assert names == {"John Connor", "Ada Lovelace"}

    def test_salary_range_filtering(self, populated_service: SqliteSearchService):
        """Verify salary min and max filtering."""
        # High earners (min salary >= 190,000): Alan Turing (200k)
        res = populated_service.search(query=None, filters={"salary_min": 190000.0})
        assert res.pagination.total_items == 1
        assert res.data[0].full_name == "Alan Turing"

    def test_multi_dimensional_sorting_with_filters(self, populated_service: SqliteSearchService):
        """Verify sorting works correctly in combination with multi-filters."""
        # Filter for UK candidates (Ada Lovelace 12 exp, Alan Turing 18 exp)
        filters = {"country": "United Kingdom"}

        # Sort by experience DESC
        res_exp_desc = populated_service.search(
            query=None, filters=filters, sort_by="experience", sort_order="desc"
        )
        assert [p.full_name for p in res_exp_desc.data] == ["Alan Turing", "Ada Lovelace"]

        # Sort by experience ASC
        res_exp_asc = populated_service.search(
            query=None, filters=filters, sort_by="experience", sort_order="asc"
        )
        assert [p.full_name for p in res_exp_asc.data] == ["Ada Lovelace", "Alan Turing"]

        # Sort by name ASC
        res_name_asc = populated_service.search(
            query=None, filters=filters, sort_by="name", sort_order="asc"
        )
        assert [p.full_name for p in res_name_asc.data] == ["Ada Lovelace", "Alan Turing"]


# ==============================================================================
# 2. Fuzzy, Prefix & Resilient Search Integration Tests
# ==============================================================================

class TestFuzzyAndResilientSearch:
    def test_prefix_search_expansion(self, populated_service: SqliteSearchService):
        """Prefix search with trailing wildcard (e.g., 'crypt*' matches 'cryptography', 'cryptanalyst')."""
        res = populated_service.search(query="crypt*")
        assert res.pagination.total_items >= 2
        names = {p.full_name for p in res.data}
        assert "Sarah Connor" in names  # skills: cryptography
        assert "Alan Turing" in names   # skills: cryptography, job: cryptographic

    def test_search_term_in_nested_experience_summary(self, populated_service: SqliteSearchService):
        """Verify query matches text inside nested experience summaries."""
        # "zero-trust" is in Sarah's experience summary
        res = populated_service.search(query="zero-trust")
        assert res.pagination.total_items == 1
        assert res.data[0].full_name == "Sarah Connor"

    def test_search_term_in_education_school(self, populated_service: SqliteSearchService):
        """Verify query matches university/school names."""
        res = populated_service.search(query="Stanford")
        assert res.pagination.total_items == 1
        assert res.data[0].full_name == "Sarah Connor"

    def test_search_with_programming_language_symbols(self, populated_service: SqliteSearchService):
        """Ensure search handles technical terms with punctuation: C++, Node.js, CI/CD."""
        res_cpp = populated_service.search(query="c++")
        assert res_cpp.pagination.total_items >= 1

        res_node = populated_service.search(query="node.js")
        assert res_node.pagination.total_items >= 1
        assert any(p.full_name == "Grace Hopper" for p in res_node.data)

    def test_search_fts_syntax_characters_safety(self, populated_service: SqliteSearchService):
        """Ensure tricky FTS characters don't raise SQLite syntax errors."""
        tricky_queries = [
            'AND OR NOT',
            'NEAR/3',
            'python AND',
            'kubernetes OR',
            '"unclosed quote',
            'title: architect',
            '(nested (parens)',
            '***wildcards***',
            'special !@#$%^&*()_+ chars',
        ]
        for query in tricky_queries:
            # Must not raise an sqlite3.OperationalError or crash
            res = populated_service.search(query=query)
            assert isinstance(res.pagination.total_items, int)

    def test_search_highlighting_applied(self, populated_service: SqliteSearchService):
        """Verify search highlighting wraps matching words with <mark> tags in highlights dict."""
        res = populated_service.search(query="Connor")
        assert res.pagination.total_items == 2
        for p in res.data:
            assert p.highlights is not None
            assert "full_name" in p.highlights
            assert any("<mark>Connor</mark>" in h for h in p.highlights["full_name"])

    def test_empty_query_returns_all_candidates_paginated(self, populated_service: SqliteSearchService):
        """Empty query returns candidates sorted and paginated."""
        res = populated_service.search(query="", page=1, limit=3)
        assert res.pagination.total_items == 5
        assert len(res.data) == 3


# ==============================================================================
# 3. Dynamic Facets Under Multi-Filter State
# ==============================================================================

class TestFacetsUnderMultiFilter:
    def test_facet_counts_adjust_to_active_filters(self, populated_service: SqliteSearchService):
        """When a country filter is applied, industry and skills facet counts reflect that subset."""
        # Unfiltered facets
        base_facets = populated_service.get_facets()
        us_count = next((b.count for b in base_facets.facets.countries if b.key == "United States"), 0)
        assert us_count == 3  # Sarah, John, Grace

        # Filter by United Kingdom
        uk_facets = populated_service.get_facets(filters={"country": "United Kingdom"})
        # Country facet itself uses disjunctive faceting, so United States is still visible with its count
        # but Skills/Industries reflect only the UK candidates (Ada, Alan)
        skills_map = {b.key: b.count for b in uk_facets.facets.skills}
        assert "algorithms" in skills_map
        assert skills_map["algorithms"] == 2  # Ada and Alan both have algorithms
        assert "docker" not in skills_map      # Docker is only possessed by John (in US)
