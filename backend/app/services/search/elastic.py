"""
Elasticsearch 8.x search engine implementation.

Provides full-text search with fuzzy matching, edge_ngram typeahead autocomplete,
dynamic faceted aggregations, and high-performance bulk indexing.

Documentation references:
- Elasticsearch Python Client: https://elasticsearch-py.readthedocs.io/en/v8.15.1/
- Elasticsearch Search API: https://www.elastic.co/guide/en/elasticsearch/reference/current/search-search.html
- Elasticsearch Aggregations: https://www.elastic.co/guide/en/elasticsearch/reference/current/search-aggregations.html
"""

import logging
import time
from typing import Any, Dict, List, Optional, Tuple

from elasticsearch import Elasticsearch, helpers
from elasticsearch.exceptions import ConnectionError as ESConnectionError
from elasticsearch.exceptions import NotFoundError, TransportError

from app.core.config import settings
from app.models.profile import (
    CanonicalProfile,
    FacetBucket,
    FacetsData,
    FacetsResponse,
    PaginationMeta,
    ProfileSummaryResponse,
    SearchExecutionMeta,
    SearchResponse,
)
from app.services.search.base import BaseSearchEngine
from app.services.search.elastic_mapping import ELASTICSEARCH_INDEX_SETTINGS

logger = logging.getLogger(__name__)


class ElasticsearchService(BaseSearchEngine):
    """Elasticsearch 8.x search engine implementation."""

    def __init__(
        self,
        url: Optional[str] = None,
        index_name: Optional[str] = None,
        client: Optional[Elasticsearch] = None,
    ) -> None:
        self.url = url or str(settings.ELASTICSEARCH_URL)
        self.index_name = index_name or settings.ELASTICSEARCH_INDEX

        if client:
            self.client = client
        else:
            self.client = Elasticsearch(
                hosts=[self.url],
                request_timeout=5.0,
                max_retries=1,
                retry_on_timeout=False,
            )
        self._last_health_check_time: float = 0.0
        self._cached_health_status: bool = False
        self._health_cache_ttl: float = 5.0

    def is_healthy(self, force: bool = False) -> bool:
        """Check if Elasticsearch cluster is responsive with cached result and fast failover timeout."""
        now = time.time()
        if not force and (now - self._last_health_check_time) < self._health_cache_ttl:
            return self._cached_health_status

        self._last_health_check_time = now
        try:
            if isinstance(self.client, Elasticsearch):
                status = bool(self.client.options(request_timeout=0.2, max_retries=0).ping())
            else:
                status = bool(self.client.ping())
            self._cached_health_status = status
            return status
        except (ESConnectionError, TransportError, Exception) as err:
            logger.debug("Elasticsearch health check failed: %s", err)
            self._cached_health_status = False
            return False

    def create_index_if_not_exists(self) -> bool:
        """Ensure search index exists with required mapping and analyzers."""
        try:
            if not self.client.indices.exists(index=self.index_name):
                self.client.indices.create(
                    index=self.index_name,
                    body=ELASTICSEARCH_INDEX_SETTINGS,
                )
                logger.info("Created Elasticsearch index '%s' with mapping.", self.index_name)
            return True
        except Exception as err:
            logger.error("Failed to create index '%s': %s", self.index_name, err)
            return False

    def delete_index(self) -> bool:
        """Delete search index if it exists."""
        try:
            if self.client.indices.exists(index=self.index_name):
                self.client.indices.delete(index=self.index_name)
                logger.info("Deleted Elasticsearch index '%s'.", self.index_name)
            return True
        except Exception as err:
            logger.error("Failed to delete index '%s': %s", self.index_name, err)
            return False

    def serialize_profile(self, profile: CanonicalProfile) -> Dict[str, Any]:
        """Convert CanonicalProfile model to Elasticsearch document dictionary."""
        data = profile.model_dump(by_alias=False)

        # Structure geo_point for Elasticsearch coordinates
        if profile.location and profile.location.coordinates:
            data["location"]["coordinates"] = {
                "lat": profile.location.coordinates.lat,
                "lon": profile.location.coordinates.lon,
            }
        elif "location" in data and "coordinates" in data["location"]:
            data["location"]["coordinates"] = None

        return data

    def index_profiles(self, profiles: List[CanonicalProfile]) -> Tuple[int, int]:
        """
        Bulk index canonical profiles into Elasticsearch.

        Returns:
            Tuple of (success_count, failed_count).
        """
        if not profiles:
            return 0, 0

        self.create_index_if_not_exists()

        actions = [
            {
                "_index": self.index_name,
                "_id": profile.id,
                "_source": self.serialize_profile(profile),
            }
            for profile in profiles
        ]

        try:
            success, failed = helpers.bulk(
                self.client,
                actions,
                stats_only=True,
                raise_on_error=False,
                chunk_size=500,
            )
            self.client.indices.refresh(index=self.index_name)
            logger.info("Indexed %d profiles into '%s' (%d failed)", success, self.index_name, failed)
            return success, failed
        except Exception as err:
            logger.error("Bulk indexing failed on index '%s': %s", self.index_name, err)
            return 0, len(profiles)

    def build_search_query(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        page: int = 1,
        limit: int = 20,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
        include_facets: bool = True,
    ) -> Dict[str, Any]:
        """
        Construct Elasticsearch query DSL with fuzzy text matching, structured filters,
        and faceted aggregations.
        """
        filters = filters or {}
        must_clauses: List[Dict[str, Any]] = []
        filter_clauses: List[Dict[str, Any]] = []

        # 1. Full-text search clause with multi-field boost, fuzziness, and nested object matching
        clean_query = (query or "").strip()
        if clean_query and clean_query != "*":
            must_clauses.append({
                "bool": {
                    "should": [
                        {
                            "multi_match": {
                                "query": clean_query,
                                "fields": [
                                    "full_name^4",
                                    "primary_job_title^3",
                                    "primary_company_name^2.5",
                                    "skills^2.5",
                                    "location.formatted^1.5",
                                    "summary^1.5",
                                    "search_blob^1",
                                ],
                                "type": "best_fields",
                                "fuzziness": "AUTO",
                                "prefix_length": 2,
                                "max_expansions": 50,
                            }
                        },
                        {
                            "nested": {
                                "path": "experiences",
                                "query": {
                                    "multi_match": {
                                        "query": clean_query,
                                        "fields": [
                                            "experiences.title^2.5",
                                            "experiences.company_name^2",
                                            "experiences.summary^1",
                                        ],
                                        "fuzziness": "AUTO",
                                        "prefix_length": 2,
                                    }
                                },
                                "score_mode": "max",
                                "inner_hits": {
                                    "size": 3,
                                    "highlight": {
                                        "fields": {
                                            "experiences.title": {},
                                            "experiences.company_name": {},
                                            "experiences.summary": {},
                                        },
                                        "pre_tags": ["<mark>"],
                                        "post_tags": ["</mark>"],
                                    },
                                },
                            }
                        },
                        {
                            "nested": {
                                "path": "education",
                                "query": {
                                    "multi_match": {
                                        "query": clean_query,
                                        "fields": [
                                            "education.school_name^2",
                                            "education.degrees^1.5",
                                            "education.majors^1",
                                            "education.summary^1",
                                        ],
                                        "fuzziness": "AUTO",
                                        "prefix_length": 2,
                                    }
                                },
                                "score_mode": "max",
                                "inner_hits": {
                                    "size": 2,
                                    "highlight": {
                                        "fields": {
                                            "education.school_name": {},
                                            "education.degrees": {},
                                            "education.majors": {},
                                        },
                                        "pre_tags": ["<mark>"],
                                        "post_tags": ["</mark>"],
                                    },
                                },
                            }
                        },
                    ],
                    "minimum_should_match": 1,
                }
            })
        else:
            must_clauses.append({"match_all": {}})

        # 2. Filter clauses
        if filters.get("industry"):
            filter_clauses.append({
                "term": {"primary_company_industry.keyword": str(filters["industry"]).lower()}
            })

        if filters.get("country"):
            filter_clauses.append({
                "term": {"location.country": str(filters["country"]).lower()}
            })

        if filters.get("locality"):
            filter_clauses.append({
                "term": {"location.locality": str(filters["locality"]).lower()}
            })

        if filters.get("skills"):
            skills_val = filters["skills"]
            if isinstance(skills_val, str):
                skills_val = [s.strip().lower() for s in skills_val.split(",") if s.strip()]
            if isinstance(skills_val, list) and skills_val:
                for s in skills_val:
                    filter_clauses.append({"term": {"skills": s.lower()}})

        if filters.get("job_title"):
            filter_clauses.append({
                "bool": {
                    "should": [
                        {"match": {"primary_job_title": str(filters["job_title"])}},
                        {
                            "nested": {
                                "path": "experiences",
                                "query": {
                                    "match": {"experiences.title": str(filters["job_title"])}
                                },
                            }
                        },
                    ],
                    "minimum_should_match": 1,
                }
            })

        if filters.get("company"):
            filter_clauses.append({
                "bool": {
                    "should": [
                        {"match": {"primary_company_name": str(filters["company"])}},
                        {
                            "nested": {
                                "path": "experiences",
                                "query": {
                                    "match": {"experiences.company_name": str(filters["company"])}
                                },
                            }
                        },
                    ],
                    "minimum_should_match": 1,
                }
            })

        if filters.get("experience_tier"):
            filter_clauses.append({
                "term": {"experience_tier.keyword": str(filters["experience_tier"])}
            })

        if filters.get("gender"):
            filter_clauses.append({
                "term": {"gender": str(filters["gender"]).lower()}
            })

        # Numeric Range Filters
        salary_min = filters.get("salary_min")
        salary_max = filters.get("salary_max")
        if salary_min is not None or salary_max is not None:
            range_filter: Dict[str, Any] = {}
            if salary_min is not None:
                range_filter["gte"] = float(salary_min)
            if salary_max is not None:
                range_filter["lte"] = float(salary_max)
            filter_clauses.append({"range": {"salary_min": range_filter}})

        exp_min = filters.get("years_experience_min") if filters.get("years_experience_min") is not None else filters.get("min_experience")
        exp_max = filters.get("years_experience_max") if filters.get("years_experience_max") is not None else filters.get("max_experience")
        if exp_min is not None or exp_max is not None:
            exp_range: Dict[str, Any] = {}
            if exp_min is not None:
                exp_range["gte"] = float(exp_min)
            if exp_max is not None:
                exp_range["lte"] = float(exp_max)
            filter_clauses.append({"range": {"inferred_years_experience": exp_range}})

        # Geo-Distance Filter
        if all(filters.get(k) is not None for k in ("lat", "lon", "radius_km")):
            filter_clauses.append({
                "geo_distance": {
                    "distance": f"{float(filters['radius_km'])}km",
                    "location.coordinates": {
                        "lat": float(filters["lat"]),
                        "lon": float(filters["lon"]),
                    },
                }
            })

        # 3. Assemble Bool Query
        bool_query: Dict[str, Any] = {"must": must_clauses}
        if filter_clauses:
            bool_query["filter"] = filter_clauses

        # 4. Sorting logic
        sort_spec: List[Dict[str, Any]] = []
        order = "asc" if str(sort_order).lower() == "asc" else "desc"

        if sort_by == "experience":
            sort_spec.append({"inferred_years_experience": {"order": order, "missing": "_last"}})
        elif sort_by == "salary":
            sort_spec.append({"salary_max": {"order": order, "missing": "_last"}})
        elif sort_by == "name":
            sort_spec.append({"full_name.keyword": {"order": order}})
        else:
            sort_spec.append({"_score": {"order": "desc"}})

        # 5. Assemble Full DSL Body
        from_offset = max(0, (page - 1) * limit)
        dsl: Dict[str, Any] = {
            "from": from_offset,
            "size": limit,
            "track_total_hits": True,
            "query": {"bool": bool_query},
            "sort": sort_spec,
            "highlight": {
                "fields": {
                    "full_name": {},
                    "primary_job_title": {},
                    "primary_company_name": {},
                    "skills": {},
                    "summary": {},
                },
                "pre_tags": ["<mark>"],
                "post_tags": ["</mark>"],
            },
        }

        # 6. Faceted Aggregations
        if include_facets:
            dsl["aggs"] = {
                "industries": {"terms": {"field": "primary_company_industry.keyword", "size": 15}},
                "skills": {"terms": {"field": "skills", "size": 25}},
                "countries": {"terms": {"field": "location.country", "size": 15}},
                "job_levels": {"terms": {"field": "primary_job_levels", "size": 10}},
                "experience_tiers": {"terms": {"field": "experience_tier", "size": 5}},
                "job_titles": {"terms": {"field": "primary_job_title.keyword", "size": 15}},
                "companies": {"terms": {"field": "primary_company_name.keyword", "size": 15}},
            }

        return dsl

    def _parse_facets(self, aggs: Dict[str, Any]) -> FacetsData:
        """Parse Elasticsearch aggregations dictionary into FacetsData model."""
        def parse_buckets(agg_key: str) -> List[FacetBucket]:
            return [
                FacetBucket(key=str(b["key"]), count=int(b["doc_count"]))
                for b in aggs.get(agg_key, {}).get("buckets", [])
                if b.get("key") is not None
                and str(b["key"]).strip() != ""
                and str(b["key"]).strip() != "[]"
                and not str(b["key"]).strip().startswith("{")
                and not str(b["key"]).strip().startswith("[")
                and len(str(b["key"]).strip()) < 60
            ]

        return FacetsData(
            industries=parse_buckets("industries"),
            skills=parse_buckets("skills"),
            countries=parse_buckets("countries"),
            jobLevels=parse_buckets("job_levels"),
            experienceTiers=parse_buckets("experience_tiers"),
            jobTitles=parse_buckets("job_titles"),
            companies=parse_buckets("companies"),
        )

    def search(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        page: int = 1,
        limit: int = 20,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
        include_facets: bool = True,
    ) -> SearchResponse:
        """Execute search in Elasticsearch and map to typed SearchResponse."""
        start_time = time.perf_counter()
        dsl = self.build_search_query(
            query=query,
            filters=filters,
            page=page,
            limit=limit,
            sort_by=sort_by,
            sort_order=sort_order,
            include_facets=include_facets,
        )

        try:
            response = self.client.search(index=self.index_name, body=dsl)
        except Exception as err:
            logger.error("Search execution failed: %s", err)
            raise

        duration_ms = (time.perf_counter() - start_time) * 1000.0

        hits_data = response.get("hits", {})
        total_items = hits_data.get("total", {}).get("value", 0)
        total_pages = (total_items + limit - 1) // limit if limit > 0 else 1

        results: List[ProfileSummaryResponse] = []
        for hit in hits_data.get("hits", []):
            source = hit.get("_source", {})
            highlights = dict(hit.get("highlight", {}) or {})

            # Consolidate highlights from nested inner_hits (experiences, education)
            inner_hits = hit.get("inner_hits", {})
            if inner_hits:
                for _path, inner_data in inner_hits.items():
                    for inner_hit in inner_data.get("hits", {}).get("hits", []):
                        inner_hl = inner_hit.get("highlight", {})
                        for field_name, snippets in inner_hl.items():
                            if field_name not in highlights:
                                highlights[field_name] = []
                            highlights[field_name].extend(snippets)

            # Construct summary response
            summary = ProfileSummaryResponse(
                id=str(hit.get("_id", source.get("id"))),
                fullName=source.get("full_name", "Unknown"),
                primaryJobTitle=source.get("primary_job_title"),
                primaryCompanyName=source.get("primary_company_name"),
                primaryCompanyIndustry=source.get("primary_company_industry"),
                location=source.get("location", {"formatted": "Unknown"}),
                inferredYearsExperience=source.get("inferred_years_experience"),
                inferredSalaryRange=source.get("inferred_salary_range"),
                skills=source.get("skills", [])[:8],
                highlights=highlights if highlights else None,
            )
            results.append(summary)

        facets_data = None
        if include_facets and "aggregations" in response:
            facets_data = self._parse_facets(response["aggregations"])

        exec_ms = round(duration_ms, 2)
        from app.core.telemetry import telemetry
        telemetry.record_query("elasticsearch", exec_ms)

        logger.info(
            "Elasticsearch search completed in %.2fms (hits=%d, page=%d)",
            exec_ms,
            total_items,
            page,
            extra={
                "event": "query_executed",
                "engine": "elasticsearch",
                "durationMs": exec_ms,
                "totalHits": total_items,
                "page": page,
                "limit": limit,
                "filtersCount": len(filters) if filters else 0,
            },
        )

        return SearchResponse(
            data=results,
            pagination=PaginationMeta(
                page=page,
                limit=limit,
                totalItems=total_items,
                totalPages=total_pages,
                hasNextPage=page < total_pages,
                hasPrevPage=page > 1,
            ),
            meta=SearchExecutionMeta(
                engine="elasticsearch",
                executionTimeMs=exec_ms,
            ),
            facets=facets_data,
        )

    def autocomplete(
        self,
        prefix: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Typeahead autocomplete suggestions querying edge_ngram fields."""
        cleaned_prefix = prefix.strip().lower()
        if not cleaned_prefix:
            return []

        dsl = {
            "size": limit,
            "query": {
                "multi_match": {
                    "query": cleaned_prefix,
                    "fields": [
                        "full_name.autocomplete^4",
                        "primary_job_title.autocomplete^3",
                        "primary_company_name.autocomplete^2",
                        "skills.autocomplete^2",
                    ],
                    "type": "best_fields",
                }
            },
            "_source": ["id", "full_name", "primary_job_title", "primary_company_name", "skills"],
        }

        try:
            response = self.client.search(index=self.index_name, body=dsl)
        except Exception as err:
            logger.error("Autocomplete search failed: %s", err)
            return []

        suggestions: List[Dict[str, Any]] = []
        seen_texts = set()

        for hit in response.get("hits", {}).get("hits", []):
            src = hit.get("_source", {})
            full_name = src.get("full_name")
            job_title = src.get("primary_job_title")
            company_name = src.get("primary_company_name")
            skills = src.get("skills", [])

            # Check full_name match
            if full_name and cleaned_prefix in full_name.lower() and full_name.lower() not in seen_texts:
                seen_texts.add(full_name.lower())
                suggestions.append({"text": full_name, "category": "People", "id": hit["_id"]})

            # Check job title match
            if job_title and cleaned_prefix in job_title.lower() and job_title.lower() not in seen_texts:
                seen_texts.add(job_title.lower())
                suggestions.append({"text": job_title, "category": "Job Titles", "id": hit["_id"]})

            # Check company match
            if company_name and cleaned_prefix in company_name.lower() and company_name.lower() not in seen_texts:
                seen_texts.add(company_name.lower())
                suggestions.append({"text": company_name, "category": "Companies", "id": hit["_id"]})

            # Check skills match
            for s in skills:
                if cleaned_prefix in s.lower() and s.lower() not in seen_texts:
                    seen_texts.add(s.lower())
                    suggestions.append({"text": s, "category": "Skills", "id": hit["_id"]})

            if len(suggestions) >= limit:
                break

        return suggestions[:limit]

    def get_facets(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
    ) -> FacetsResponse:
        """Calculate dynamic faceted aggregations for current search filters."""
        dsl = self.build_search_query(
            query=query,
            filters=filters,
            page=1,
            limit=0,  # Only calculate aggregations, no document hits needed
            include_facets=True,
        )

        try:
            response = self.client.search(index=self.index_name, body=dsl)
        except Exception as err:
            logger.error("Facets aggregation failed: %s", err)
            raise

        aggs = response.get("aggregations", {})
        facets_data = self._parse_facets(aggs)
        return FacetsResponse(facets=facets_data)

    def get_profile(self, profile_id: str) -> Optional[CanonicalProfile]:
        """
        Retrieve a single canonical profile by its unique id from Elasticsearch.

        Returns:
            CanonicalProfile if found, or None.
        """
        if not profile_id:
            return None

        try:
            res = self.client.get(index=self.index_name, id=profile_id)
            if res.get("found") and "_source" in res:
                return CanonicalProfile.model_validate(res["_source"])
        except Exception as err:
            logger.debug("Failed to retrieve profile '%s' from Elasticsearch: %s", profile_id, err)

        return None

    def count_profiles(self) -> int:
        """Return the total number of profiles indexed in Elasticsearch."""
        try:
            if self.is_healthy():
                opt_client = self.client.options(request_timeout=0.5, max_retries=0)
                if opt_client.indices.exists(index=self.index_name):
                    res = opt_client.count(index=self.index_name)
                    return int(res.get("count", 0))
        except Exception as err:
            logger.debug("Failed to count profiles in Elasticsearch: %s", err)

        return 0

    def get_cluster_health(self) -> Optional[str]:
        """Return the Elasticsearch cluster status ('green', 'yellow', 'red') or None."""
        try:
            if self.is_healthy():
                health = self.client.options(request_timeout=0.5, max_retries=0).cluster.health()
                return health.get("status")
        except Exception as err:
            logger.debug("Failed to get Elasticsearch cluster health: %s", err)

        return None
