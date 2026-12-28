"""
Unit and integration tests for Elasticsearch 8.x mapping, query builder, and search service.
"""

import os
from unittest.mock import MagicMock

import pytest

from app.models.profile import (
    CanonicalProfile,
    LocationCoordinates,
    LocationInfo,
)
from app.services.search.elastic import ElasticsearchService
from app.services.search.elastic_mapping import ELASTICSEARCH_INDEX_SETTINGS


@pytest.fixture
def mock_es_client():
    return MagicMock()


@pytest.fixture
def es_service(mock_es_client):
    return ElasticsearchService(
        url="http://localhost:9200",
        index_name="test_linkedin_profiles",
        client=mock_es_client,
    )


@pytest.fixture
def sample_profile() -> CanonicalProfile:
    return CanonicalProfile(
        id="profile-test-1",
        fullName="Grace Hopper",
        firstName="Grace",
        lastName="Hopper",
        primaryJobTitle="Chief Scientist",
        primaryCompanyName="US Navy",
        primaryCompanyIndustry="Military & Defense",
        location=LocationInfo(
            formatted="Arlington, Virginia, United States",
            country="United States",
            locality="Arlington",
            coordinates=LocationCoordinates(lat=38.89, lon=-77.08),
        ),
        skills=["compilers", "cobol", "systems architecture"],
        skillsNormalized=["compilers", "cobol", "systems architecture"],
        inferredYearsExperience=30.0,
        inferredSalaryRange="150,000-200,000",
        salaryMin=150000.0,
        salaryMax=200000.0,
    )


class TestElasticsearchMapping:
    """Validate index settings, custom token filters, and schema mappings."""

    def test_settings_contain_edge_ngram_filter(self):
        settings = ELASTICSEARCH_INDEX_SETTINGS["settings"]
        filters = settings["analysis"]["filter"]
        assert "autocomplete_filter" in filters
        assert filters["autocomplete_filter"]["type"] == "edge_ngram"
        assert filters["autocomplete_filter"]["min_gram"] == 2
        assert filters["autocomplete_filter"]["max_gram"] == 20

    def test_settings_contain_autocomplete_analyzers(self):
        analyzers = ELASTICSEARCH_INDEX_SETTINGS["settings"]["analysis"]["analyzer"]
        assert "autocomplete_index_analyzer" in analyzers
        assert "autocomplete_search_analyzer" in analyzers
        assert "autocomplete_filter" in analyzers["autocomplete_index_analyzer"]["filter"]
        assert "autocomplete_filter" not in analyzers["autocomplete_search_analyzer"]["filter"]

    def test_settings_contain_lowercase_normalizer(self):
        normalizers = ELASTICSEARCH_INDEX_SETTINGS["settings"]["analysis"]["normalizer"]
        assert "lowercase_normalizer" in normalizers
        assert "lowercase" in normalizers["lowercase_normalizer"]["filter"]

    def test_properties_mapping_fields(self):
        props = ELASTICSEARCH_INDEX_SETTINGS["mappings"]["properties"]
        assert "full_name" in props
        assert "autocomplete" in props["full_name"]["fields"]
        assert "primary_job_title" in props
        assert "primary_company_name" in props
        assert "skills" in props
        assert props["location"]["properties"]["coordinates"]["type"] == "geo_point"
        assert "search_blob" in props


class TestDocumentSerialization:
    """Test converting CanonicalProfile to Elasticsearch document structure."""

    def test_geo_point_serialization(
        self, es_service: ElasticsearchService, sample_profile: CanonicalProfile
    ):
        doc = es_service.serialize_profile(sample_profile)
        assert doc["id"] == "profile-test-1"
        assert doc["full_name"] == "Grace Hopper"
        assert doc["location"]["coordinates"] == {"lat": 38.89, "lon": -77.08}

    def test_null_coordinates_handled(self, es_service: ElasticsearchService):
        p = CanonicalProfile(
            id="p-no-geo",
            fullName="No Geo User",
            location=LocationInfo(formatted="Remote"),
        )
        doc = es_service.serialize_profile(p)
        assert doc["location"]["coordinates"] is None


class TestQueryDSLBuilder:
    """Test constructing query DSL for fuzzy search, filters, ranges, and sorting."""

    def test_fuzzy_multi_match_and_nested_query(self, es_service: ElasticsearchService):
        dsl = es_service.build_search_query(query="python engineer")
        must_clauses = dsl["query"]["bool"]["must"]
        assert len(must_clauses) == 1

        should_clauses = must_clauses[0]["bool"]["should"]
        assert len(should_clauses) == 3

        # 1. Root multi_match
        root_multi_match = should_clauses[0]["multi_match"]
        assert root_multi_match["query"] == "python engineer"
        assert root_multi_match["fuzziness"] == "AUTO"
        assert "full_name^4" in root_multi_match["fields"]
        assert "primary_job_title^3" in root_multi_match["fields"]
        assert "skills^2.5" in root_multi_match["fields"]

        # 2. Nested experiences query with inner_hits
        nested_exp = should_clauses[1]["nested"]
        assert nested_exp["path"] == "experiences"
        assert nested_exp["score_mode"] == "max"
        assert "inner_hits" in nested_exp
        assert "experiences.title" in nested_exp["inner_hits"]["highlight"]["fields"]
        exp_match = nested_exp["query"]["multi_match"]
        assert exp_match["query"] == "python engineer"
        assert "experiences.title^2.5" in exp_match["fields"]

        # 3. Nested education query with inner_hits
        nested_edu = should_clauses[2]["nested"]
        assert nested_edu["path"] == "education"
        assert nested_edu["score_mode"] == "max"
        assert "inner_hits" in nested_edu
        assert "education.school_name" in nested_edu["inner_hits"]["highlight"]["fields"]
        edu_match = nested_edu["query"]["multi_match"]
        assert edu_match["query"] == "python engineer"
        assert "education.school_name^2" in edu_match["fields"]

    def test_empty_query_matches_all(self, es_service: ElasticsearchService):
        dsl = es_service.build_search_query(query="")
        assert dsl["query"]["bool"]["must"] == [{"match_all": {}}]

        dsl_star = es_service.build_search_query(query="*")
        assert dsl_star["query"]["bool"]["must"] == [{"match_all": {}}]

    def test_structured_filters(self, es_service: ElasticsearchService):
        filters = {
            "industry": "Software",
            "country": "United States",
            "skills": ["python", "docker"],
            "experience_tier": "6-10 years (Senior)",
            "salary_min": 100000,
            "salary_max": 160000,
            "years_experience_min": 5,
            "job_title": "Engineer",
            "company": "Google",
        }
        dsl = es_service.build_search_query(query="developer", filters=filters)
        filter_clauses = dsl["query"]["bool"]["filter"]

        # Check industry term filter
        assert any(
            f.get("term", {}).get("primary_company_industry.keyword") == "software" for f in filter_clauses
        )
        # Check country term filter
        assert any(f.get("term", {}).get("location.country") == "united states" for f in filter_clauses)
        # Check skills conjunctive term filters
        assert all(
            any(f.get("term", {}).get("skills") == s for f in filter_clauses) for s in ["python", "docker"]
        )
        # Check salary range filter
        assert any("salary_min" in f.get("range", {}) for f in filter_clauses)
        # Check experience range filter
        assert any("inferred_years_experience" in f.get("range", {}) for f in filter_clauses)
        # Check experience_tier filter
        assert any(f.get("term", {}).get("experience_tier") == "6-10 years (Senior)" for f in filter_clauses)
        # Check job_title matches primary keyword
        assert any(f.get("term", {}).get("primary_job_title.keyword") == "engineer" for f in filter_clauses)
        # Check company matches primary keyword
        assert any(f.get("term", {}).get("primary_company_name.keyword") == "google" for f in filter_clauses)

    def test_geo_distance_filter(self, es_service: ElasticsearchService):
        filters = {"lat": 37.77, "lon": -122.41, "radius_km": 50}
        dsl = es_service.build_search_query(query="tech", filters=filters)
        filter_clauses = dsl["query"]["bool"]["filter"]

        geo_clause = next(f for f in filter_clauses if "geo_distance" in f)
        assert geo_clause["geo_distance"]["distance"] == "50.0km"
        assert geo_clause["geo_distance"]["location.coordinates"]["lat"] == 37.77

    def test_sorting_options(self, es_service: ElasticsearchService):
        dsl_exp = es_service.build_search_query(sort_by="experience", sort_order="desc")
        assert dsl_exp["sort"][0]["inferred_years_experience"]["order"] == "desc"

        dsl_sal = es_service.build_search_query(sort_by="salary", sort_order="asc")
        assert dsl_sal["sort"][0]["salary_max"]["order"] == "asc"

        dsl_name = es_service.build_search_query(sort_by="name", sort_order="asc")
        assert dsl_name["sort"][0]["full_name.keyword"]["order"] == "asc"

    def test_faceted_aggregations_included(self, es_service: ElasticsearchService):
        dsl = es_service.build_search_query(query="data", include_facets=True)
        assert "aggs" in dsl
        assert "all_profiles" in dsl["aggs"]
        sub_aggs = dsl["aggs"]["all_profiles"]["aggs"]
        assert "industries_filter" in sub_aggs
        assert "skills_filter" in sub_aggs
        assert "countries_filter" in sub_aggs
        assert "experience_tiers_filter" in sub_aggs


class TestElasticsearchServiceExecution:
    """Test client interaction, search parsing, and health checking."""

    def test_health_check_healthy(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.ping.return_value = True
        assert es_service.is_healthy() is True

    def test_health_check_unhealthy(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.ping.side_effect = Exception("Connection refused")
        assert es_service.is_healthy() is False

    def test_search_execution_and_response_mapping(
        self, es_service: ElasticsearchService, mock_es_client: MagicMock
    ):
        mock_es_client.search.return_value = {
            "hits": {
                "total": {"value": 1, "relation": "eq"},
                "hits": [
                    {
                        "_id": "id-123",
                        "_source": {
                            "full_name": "Alan Turing",
                            "primary_job_title": "Cryptanalyst",
                            "primary_company_name": "Bletchley Park",
                            "location": {"formatted": "London, UK"},
                            "skills": ["cryptography", "logic"],
                            "inferred_years_experience": 15.0,
                        },
                        "highlight": {"full_name": ["<mark>Alan</mark> Turing"]},
                    }
                ],
            }
        }

        response = es_service.search(query="Alan", page=1, limit=10, include_facets=False)

        assert response.pagination.total_items == 1
        assert response.pagination.page == 1
        assert len(response.data) == 1
        result = response.data[0]
        assert result.id == "id-123"
        assert result.full_name == "Alan Turing"
        assert result.highlights == {"full_name": ["<mark>Alan</mark> Turing"]}
        assert response.meta.engine == "elasticsearch"
        assert response.facets is None

    def test_search_execution_with_inline_facets(
        self, es_service: ElasticsearchService, mock_es_client: MagicMock
    ):
        mock_es_client.search.return_value = {
            "hits": {
                "total": {"value": 2, "relation": "eq"},
                "hits": [
                    {
                        "_id": "id-1",
                        "_source": {
                            "full_name": "Ada Lovelace",
                            "primary_job_title": "Mathematician",
                        },
                    }
                ],
            },
            "aggregations": {
                "industries": {"buckets": [{"key": "Computer Hardware", "doc_count": 5}]},
                "skills": {
                    "buckets": [{"key": "python", "doc_count": 12}, {"key": "algorithms", "doc_count": 8}]
                },
                "countries": {"buckets": [{"key": "united kingdom", "doc_count": 4}]},
                "job_levels": {"buckets": [{"key": "Senior", "doc_count": 3}]},
                "experience_tiers": {"buckets": [{"key": "6-10 years (Senior)", "doc_count": 2}]},
            },
        }

        response = es_service.search(query="Ada", page=1, limit=10, include_facets=True)
        assert response.facets is not None
        assert len(response.facets.industries) == 1
        assert response.facets.industries[0].key == "Computer Hardware"
        assert response.facets.industries[0].count == 5
        assert len(response.facets.skills) == 2
        assert response.facets.skills[0].key == "python"
        assert response.facets.skills[0].count == 12

    def test_search_execution_with_nested_highlights(
        self, es_service: ElasticsearchService, mock_es_client: MagicMock
    ):
        mock_es_client.search.return_value = {
            "hits": {
                "total": {"value": 1, "relation": "eq"},
                "hits": [
                    {
                        "_id": "id-456",
                        "_source": {
                            "full_name": "Dennis Ritchie",
                            "primary_job_title": "Computer Scientist",
                            "primary_company_name": "Bell Labs",
                        },
                        "highlight": {"full_name": ["<mark>Dennis</mark> Ritchie"]},
                        "inner_hits": {
                            "experiences": {
                                "hits": {
                                    "hits": [
                                        {
                                            "highlight": {
                                                "experiences.title": ["<mark>Principal</mark> Researcher"],
                                                "experiences.summary": [
                                                    "Worked on the <mark>C</mark> language"
                                                ],
                                            }
                                        }
                                    ]
                                }
                            }
                        },
                    }
                ],
            }
        }

        response = es_service.search(query="Dennis C", page=1, limit=10)
        assert len(response.data) == 1
        item = response.data[0]
        assert item.highlights is not None
        assert "full_name" in item.highlights
        assert "experiences.title" in item.highlights
        assert item.highlights["experiences.title"] == ["<mark>Principal</mark> Researcher"]
        assert "experiences.summary" in item.highlights

    def test_get_facets_standalone(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.search.return_value = {
            "hits": {"total": {"value": 0}, "hits": []},
            "aggregations": {
                "industries": {"buckets": [{"key": "Tech", "doc_count": 10}]},
                "skills": {"buckets": [{"key": "rust", "doc_count": 7}]},
                "countries": {"buckets": [{"key": "germany", "doc_count": 3}]},
                "job_levels": {"buckets": []},
                "experience_tiers": {"buckets": []},
            },
        }

        facets_resp = es_service.get_facets(query="engineer")
        assert facets_resp.facets.industries[0].key == "Tech"
        assert facets_resp.facets.skills[0].key == "rust"

    def test_autocomplete_parsing(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.search.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "p-1",
                        "_source": {
                            "full_name": "Software Engineer",
                            "primary_job_title": "Senior Software Engineer",
                            "primary_company_name": "Software House",
                            "skills": ["software testing", "python"],
                        },
                    }
                ]
            }
        }

        suggestions = es_service.autocomplete("soft", limit=5)
        assert len(suggestions) >= 1
        assert any(s["category"] in ("People", "Job Titles", "Companies", "Skills") for s in suggestions)


class TestElasticsearchDisjunctiveFaceting:
    """Validate disjunctive faceting queries, stop words filtering, and selected bucket prioritization."""

    def test_build_filter_clauses_exclusion(self, es_service: ElasticsearchService):
        filters = {
            "industry": "Software",
            "country": "United States",
            "job_title": "Engineer",
            "company": "Google",
        }
        # Excluding industry leaves country, job_title, company
        clauses_no_ind = es_service._build_filter_clauses(filters, exclude_keys=["industry"])
        assert not any(
            f.get("term", {}).get("primary_company_industry.keyword") == "software" for f in clauses_no_ind
        )
        assert any(f.get("term", {}).get("location.country") == "united states" for f in clauses_no_ind)
        assert any(f.get("term", {}).get("primary_job_title.keyword") == "engineer" for f in clauses_no_ind)

        # Excluding job_title leaves industry, country, company
        clauses_no_jt = es_service._build_filter_clauses(filters, exclude_keys=["job_title"])
        assert not any(
            f.get("term", {}).get("primary_job_title.keyword") == "engineer" for f in clauses_no_jt
        )
        assert any(
            f.get("term", {}).get("primary_company_industry.keyword") == "software" for f in clauses_no_jt
        )

    def test_parse_facets_disjunctive_structure(self, es_service: ElasticsearchService):
        aggs = {
            "all_profiles": {
                "industries_filter": {
                    "industries": {
                        "buckets": [{"key": "IT", "doc_count": 25}, {"key": "Finance", "doc_count": 10}]
                    }
                },
                "countries_filter": {"countries": {"buckets": [{"key": "United States", "doc_count": 50}]}},
                "job_titles_filter": {
                    "job_titles": {
                        "buckets": [{"key": "Engineer", "doc_count": 15}, {"key": "Manager", "doc_count": 8}]
                    }
                },
                "companies_filter": {"companies": {"buckets": []}},
                "job_levels_filter": {"job_levels": {"buckets": []}},
                "experience_tiers_filter": {"experience_tiers": {"buckets": []}},
                "skills_filter": {
                    "skills": {
                        "buckets": [
                            {"key": "python", "doc_count": 30},
                            {"key": "united states", "doc_count": 100},  # Geographic stop word
                            {"key": "docker", "doc_count": 20},
                        ]
                    }
                },
            }
        }
        facets = es_service._parse_facets(aggs, filters={"industry": "Finance", "skills": ["docker"]})

        # Industries preserved with Finance prioritized
        assert len(facets.industries) == 2
        assert facets.industries[0].key == "Finance"  # Prioritized because it was selected
        assert facets.industries[1].key == "IT"

        # Stop words stripped from skills, and selected skill prioritized
        skill_keys = [s.key for s in facets.skills]
        assert "united states" not in skill_keys
        assert "python" in skill_keys
        assert "docker" in skill_keys
        assert facets.skills[0].key == "docker"  # Prioritized because it was selected

    @pytest.mark.skipif(os.getenv("RUN_ISOLATED_ES") != "1", reason="Requires isolated Elasticsearch fixture")
    def test_live_disjunctive_faceting_and_count_accuracy(self):
        """An explicitly requested local integration run must have its synthetic index."""
        live_es = ElasticsearchService(url="http://127.0.0.1:9200", index_name="synthetic_test_profiles")
        assert live_es.is_healthy(force=True), "Isolated Elasticsearch is unavailable"

        # Query live ES for facets
        facets_resp = live_es.get_facets()
        assert facets_resp.facets.job_titles, "Seed the isolated synthetic index before testing"

        target_title = facets_resp.facets.job_titles[0].key
        expected_count = facets_resp.facets.job_titles[0].count

        # Filter by this job title
        search_res = live_es.search(filters={"job_title": target_title}, limit=10)
        assert search_res.pagination.total_items == expected_count, (
            f"Expected {expected_count} hits for job title '{target_title}', but got {search_res.pagination.total_items}"
        )
