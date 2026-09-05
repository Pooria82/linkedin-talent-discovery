"""
Unit and integration tests for Elasticsearch 8.x mapping, query builder, and search service.
"""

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

    def test_geo_point_serialization(self, es_service: ElasticsearchService, sample_profile: CanonicalProfile):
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

    def test_fuzzy_multi_match_query(self, es_service: ElasticsearchService):
        dsl = es_service.build_search_query(query="python engineer")
        must_clauses = dsl["query"]["bool"]["must"]
        assert len(must_clauses) == 1
        multi_match = must_clauses[0]["multi_match"]
        assert multi_match["query"] == "python engineer"
        assert multi_match["fuzziness"] == "AUTO"
        assert "full_name^3" in multi_match["fields"]
        assert "primary_job_title^2.5" in multi_match["fields"]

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
        }
        dsl = es_service.build_search_query(query="developer", filters=filters)
        filter_clauses = dsl["query"]["bool"]["filter"]

        # Check industry term filter
        assert any(f.get("term", {}).get("primary_company_industry.keyword") == "software" for f in filter_clauses)
        # Check country term filter
        assert any(f.get("term", {}).get("location.country") == "united states" for f in filter_clauses)
        # Check skills terms filter
        assert any(f.get("terms", {}).get("skills") == ["python", "docker"] for f in filter_clauses)
        # Check salary range filter
        assert any("salary_min" in f.get("range", {}) for f in filter_clauses)
        # Check experience range filter
        assert any("inferred_years_experience" in f.get("range", {}) for f in filter_clauses)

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
        assert "industries" in dsl["aggs"]
        assert "skills" in dsl["aggs"]
        assert "countries" in dsl["aggs"]
        assert "experience_tiers" in dsl["aggs"]


class TestElasticsearchServiceExecution:
    """Test client interaction, search parsing, and health checking."""

    def test_health_check_healthy(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.ping.return_value = True
        assert es_service.is_healthy() is True

    def test_health_check_unhealthy(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
        mock_es_client.ping.side_effect = Exception("Connection refused")
        assert es_service.is_healthy() is False

    def test_search_execution_and_response_mapping(self, es_service: ElasticsearchService, mock_es_client: MagicMock):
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
                        "highlight": {
                            "full_name": ["<mark>Alan</mark> Turing"]
                        },
                    }
                ],
            }
        }

        response = es_service.search(query="Alan", page=1, limit=10)

        assert response.pagination.total_items == 1
        assert response.pagination.page == 1
        assert len(response.data) == 1
        result = response.data[0]
        assert result.id == "id-123"
        assert result.full_name == "Alan Turing"
        assert result.highlights == {"full_name": ["<mark>Alan</mark> Turing"]}
        assert response.meta.engine == "elasticsearch"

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
