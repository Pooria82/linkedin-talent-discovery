"""
SQLite FTS5 full-text search fallback engine.

Provides relational storage and full-text search using SQLite FTS5 with BM25 ranking,
dynamic parameterized WHERE clauses, multi-field highlight generation, and real-time
faceted aggregations.

Documentation references:
- SQLite FTS5: https://www.sqlite.org/fts5.html
- SQLite Query Planner & Indexes: https://www.sqlite.org/queryplanner.html
- SQLite JSON Functions: https://www.sqlite.org/json1.html
"""

from contextlib import contextmanager
import json
import logging
import math
import os
from pathlib import Path
import re
import unicodedata
import sqlite3
import time
from typing import Any, Dict, Generator, List, Optional, Tuple

from app.core.config import settings
from app.etl.sanitizer import ProfileSanitizer
from app.models.profile import (
    CanonicalProfile,
    FacetBucket,
    FacetsData,
    FacetsResponse,
    PaginationMeta,
    ProfileSummaryResponse,
    LocationInfo,
    SearchExecutionMeta,
    SearchResponse,
)
from app.services.search.base import BaseSearchEngine
from app.services.search.sqlite_schema import SQLITE_INIT_SCHEMA, SQLITE_PRAGMAS

logger = logging.getLogger(__name__)


class SqliteSearchService(BaseSearchEngine):
    """
    High-performance relational and FTS5 search engine fallback.
    Implements BaseSearchEngine to ensure transparent switching with Elasticsearch.
    """

    def __init__(
        self,
        db_path: Optional[str] = None,
        connection: Optional[sqlite3.Connection] = None,
    ) -> None:
        self._custom_conn = connection
        self.read_only = False

        if db_path:
            self.db_path = db_path
        else:
            db_url = str(settings.DATABASE_URL)
            if db_url.startswith("sqlite:///"):
                self.db_path = db_url.replace("sqlite:///", "", 1)
            else:
                self.db_path = db_url

        if self.db_path and self.db_path != ":memory:":
            dirname = os.path.dirname(os.path.abspath(self.db_path))
            os.makedirs(dirname, exist_ok=True)

    @contextmanager
    def get_connection(self) -> Generator[sqlite3.Connection, None, None]:
        """Provide a contextual thread-safe SQLite connection with row factory and pragmas."""
        if self._custom_conn is not None:
            self._custom_conn.row_factory = sqlite3.Row
            yield self._custom_conn
            return

        conn = sqlite3.connect(
            Path(self.db_path).resolve().as_uri() + "?mode=ro&immutable=1"
            if self.read_only
            else self.db_path,
            uri=self.read_only,
            check_same_thread=False,
            timeout=3.0,
        )
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA foreign_keys = ON;")
            conn.execute("PRAGMA synchronous = NORMAL;")
            conn.execute("PRAGMA temp_store = MEMORY;")
            conn.execute("PRAGMA cache_size = -4096;")
            conn.execute("PRAGMA mmap_size = 8388608;")
            yield conn
        finally:
            conn.close()

    def is_healthy(self) -> bool:
        """Verify SQLite database connectivity and readability."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT count(*) FROM profiles_fts WHERE profiles_fts MATCH 'engineer';")
                result = cursor.fetchone()
                return result is not None and (not self.read_only or result[0] > 0)
        except Exception as err:
            logger.debug("SQLite health check failed: %s", err)
            return False

    def create_index_if_not_exists(self) -> bool:
        """Create relational tables, B-tree indexes, and FTS5 virtual table."""
        try:
            with self.get_connection() as conn:
                conn.executescript(SQLITE_PRAGMAS)
                conn.executescript(SQLITE_INIT_SCHEMA)
                conn.commit()
            logger.info("Initialized SQLite database schema at '%s'", self.db_path)
            return True
        except Exception as err:
            logger.error("Failed to initialize SQLite schema: %s", err)
            return False

    def index_profiles(self, profiles: List[CanonicalProfile]) -> Tuple[int, int]:
        """
        Bulk index canonical profiles into relational tables and FTS5 index.

        Returns:
            Tuple of (success_count, failed_count).
        """
        if not profiles:
            return 0, 0

        self.create_index_if_not_exists()

        success = 0
        failed = 0

        with self.get_connection() as conn:
            cursor = conn.cursor()
            try:
                cursor.execute("BEGIN TRANSACTION;")

                for profile in profiles:
                    try:
                        # Extract location and coordinates
                        loc = profile.location
                        lat = loc.coordinates.lat if loc and loc.coordinates else None
                        lon = loc.coordinates.lon if loc and loc.coordinates else None
                        formatted_loc = loc.formatted if loc else None
                        country = loc.country if loc else None
                        region = loc.region if loc else None
                        locality = loc.locality if loc else None

                        # Experience tier
                        exp_tier = ProfileSanitizer.categorize_experience_tier(
                            profile.inferred_years_experience
                        )

                        # Full serialized JSON
                        raw_profile_json = profile.model_dump_json(by_alias=False)
                        skills_json = json.dumps(profile.skills or [])
                        job_levels_json = json.dumps(profile.primary_job_levels or [])

                        # 1. Upsert into core profiles table
                        cursor.execute(
                            """
                            INSERT OR REPLACE INTO profiles (
                                id, full_name, first_name, last_name,
                                primary_job_title, primary_company_name, primary_company_industry,
                                country, region, locality, formatted_location,
                                lat, lon, inferred_years_experience, inferred_salary_range,
                                salary_min, salary_max, experience_tier, gender,
                                job_levels_json, skills_json, profile_json
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                            """,
                            (
                                profile.id,
                                profile.full_name,
                                profile.first_name,
                                profile.last_name,
                                profile.primary_job_title,
                                profile.primary_company_name,
                                profile.primary_company_industry,
                                country,
                                region,
                                locality,
                                formatted_loc,
                                lat,
                                lon,
                                profile.inferred_years_experience,
                                profile.inferred_salary_range,
                                profile.salary_min,
                                profile.salary_max,
                                exp_tier,
                                profile.gender,
                                job_levels_json,
                                skills_json,
                                raw_profile_json,
                            ),
                        )

                        # 2. Relational experiences
                        cursor.execute("DELETE FROM experiences WHERE profile_id = ?;", (profile.id,))
                        if profile.experiences:
                            cursor.executemany(
                                """
                                INSERT INTO experiences (
                                    profile_id, title, company_name, start_date, end_date, is_primary, summary
                                ) VALUES (?, ?, ?, ?, ?, ?, ?);
                                """,
                                [
                                    (
                                        profile.id,
                                        exp.title,
                                        exp.company_name,
                                        exp.start_date,
                                        exp.end_date,
                                        1 if getattr(exp, "is_primary", False) else 0,
                                        exp.summary,
                                    )
                                    for exp in profile.experiences
                                ],
                            )

                        # 3. Relational education
                        cursor.execute("DELETE FROM education WHERE profile_id = ?;", (profile.id,))
                        if profile.education:
                            cursor.executemany(
                                """
                                INSERT INTO education (
                                    profile_id, school_name, degrees_json, majors_json, summary
                                ) VALUES (?, ?, ?, ?, ?);
                                """,
                                [
                                    (
                                        profile.id,
                                        edu.school_name,
                                        json.dumps(edu.degrees or []),
                                        json.dumps(edu.majors or []),
                                        edu.summary,
                                    )
                                    for edu in profile.education
                                ],
                            )

                        # 4. FTS5 Indexing
                        cursor.execute("DELETE FROM profiles_fts WHERE id = ?;", (profile.id,))

                        exp_texts = " ".join(
                            [
                                f"{e.title or ''} {e.company_name or ''} {e.summary or ''}"
                                for e in profile.experiences
                            ]
                        )
                        edu_texts = " ".join(
                            [
                                f"{ed.school_name or ''} {' '.join(ed.degrees or [])} {' '.join(ed.majors or [])} {ed.summary or ''}"
                                for ed in profile.education
                            ]
                        )
                        skills_text = " ".join(profile.skills or [])
                        search_blob = profile.search_blob or (
                            f"{profile.full_name} {profile.primary_job_title or ''} "
                            f"{profile.primary_company_name or ''} {skills_text} {exp_texts} {edu_texts}"
                        )

                        cursor.execute(
                            """
                            INSERT INTO profiles_fts (
                                id, full_name, primary_job_title, primary_company_name,
                                skills, summary, experiences_text, education_text, search_blob
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
                            """,
                            (
                                profile.id,
                                profile.full_name,
                                profile.primary_job_title or "",
                                profile.primary_company_name or "",
                                skills_text,
                                profile.summary or "",
                                exp_texts,
                                edu_texts,
                                search_blob,
                            ),
                        )
                        success += 1
                    except Exception:
                        # Keep relational rows, serialized profiles and FTS in sync.
                        conn.rollback()
                        logger.warning("Rolled back profile batch after indexing error")
                        return 0, len(profiles)

                conn.commit()
                logger.info("Successfully indexed %d profiles into SQLite (%d failed)", success, failed)
            except Exception as tx_err:
                conn.rollback()
                logger.error("Transaction error during SQLite bulk indexing: %s", tx_err)
                return 0, len(profiles)

        return success, failed

    def _sanitize_fts_query(self, query: str) -> str:
        """Sanitize raw query string into safe prefix-matched FTS5 syntax."""
        # Keep dotted names as phrases. unicode61 treats standalone symbols
        # as separators, so never require an empty phrase alongside a real term.
        cleaned = re.sub(r"[^\w\s+#.\-]", " ", unicodedata.normalize("NFC", query))
        tokens = [word for word in cleaned.split() if any(ch.isalnum() for ch in word)]
        return " ".join(f'"{token}"*' for token in tokens)

    def _build_where_clause(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
    ) -> Tuple[str, List[Any], bool]:
        """
        Build dynamic parameterized WHERE clause, parameter list, and FTS active flag.
        Shared between search queries and CTE facet queries (DRY).
        """
        filters = filters or {}
        where_conditions: List[str] = []
        params: List[Any] = []

        clean_query = (query or "").strip()
        fts_query = self._sanitize_fts_query(clean_query) if clean_query and clean_query != "*" else ""
        is_fts_active = bool(fts_query)

        # 1. Full-text search match condition
        if is_fts_active:
            where_conditions.append("profiles_fts MATCH ?")
            params.append(fts_query)

        # 2. Dynamic filter clauses
        if filters.get("industry"):
            where_conditions.append("LOWER(profiles.primary_company_industry) = LOWER(?)")
            params.append(str(filters["industry"]).strip())

        if filters.get("country"):
            where_conditions.append("LOWER(profiles.country) = LOWER(?)")
            params.append(str(filters["country"]).strip())

        if filters.get("locality"):
            where_conditions.append("LOWER(profiles.locality) = LOWER(?)")
            params.append(str(filters["locality"]).strip())

        if filters.get("gender"):
            where_conditions.append("LOWER(profiles.gender) = LOWER(?)")
            params.append(str(filters["gender"]).strip())

        if filters.get("experience_tier"):
            where_conditions.append("profiles.experience_tier = ?")
            params.append(str(filters["experience_tier"]).strip())

        # Skills filter (supports comma-separated string or list)
        if filters.get("skills"):
            skills_val = filters["skills"]
            if isinstance(skills_val, str):
                skills_val = [s.strip() for s in skills_val.split(",") if s.strip()]
            if isinstance(skills_val, list) and skills_val:
                for skill in skills_val:
                    where_conditions.append(
                        "EXISTS (SELECT 1 FROM json_each(profiles.skills_json) WHERE LOWER(value) = LOWER(?))"
                    )
                    params.append(skill.strip())

        # Job title filter (aligns with primary job title facet)
        if filters.get("job_title"):
            where_conditions.append("LOWER(profiles.primary_job_title) = LOWER(?)")
            params.append(str(filters["job_title"]).strip())

        # Company filter (aligns with primary company facet)
        if filters.get("company"):
            where_conditions.append("LOWER(profiles.primary_company_name) = LOWER(?)")
            params.append(str(filters["company"]).strip())

        # Salary range filters
        salary_min = filters.get("salary_min")
        salary_max = filters.get("salary_max")
        if salary_min is not None:
            where_conditions.append("profiles.salary_min >= ?")
            params.append(float(salary_min))
        if salary_max is not None:
            where_conditions.append("profiles.salary_max <= ?")
            params.append(float(salary_max))

        # Experience range filters
        exp_min = (
            filters.get("years_experience_min")
            if filters.get("years_experience_min") is not None
            else filters.get("min_experience")
        )
        exp_max = (
            filters.get("years_experience_max")
            if filters.get("years_experience_max") is not None
            else filters.get("max_experience")
        )
        if exp_min is not None:
            where_conditions.append("profiles.inferred_years_experience >= ?")
            params.append(float(exp_min))
        if exp_max is not None:
            where_conditions.append("profiles.inferred_years_experience <= ?")
            params.append(float(exp_max))

        # Geo-distance bounding box approximation
        if all(filters.get(k) is not None for k in ("lat", "lon", "radius_km")):
            lat = float(filters["lat"])
            lon = float(filters["lon"])
            radius_km = float(filters["radius_km"])
            lat_delta = radius_km / 111.0
            lon_delta = radius_km / (111.0 * max(0.1, abs(math.cos(math.radians(lat)))))

            where_conditions.append("profiles.lat BETWEEN ? AND ? AND profiles.lon BETWEEN ? AND ?")
            params.extend([lat - lat_delta, lat + lat_delta, lon - lon_delta, lon + lon_delta])

        where_clause = " WHERE " + " AND ".join(where_conditions) if where_conditions else ""
        return where_clause, params, is_fts_active

    def build_search_query(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 20,
    ) -> Tuple[str, List[Any], str, List[Any], bool]:
        """
        Construct dynamic parameterized SQL query with FTS5 matching, filters, and sorting.

        Returns:
            Tuple of (select_sql, select_params, count_sql, count_params, is_fts_active).
        """
        where_clause, params, is_fts_active = self._build_where_clause(query, filters)

        # 3. Base Table Join
        join_clause = "JOIN profiles_fts ON profiles.id = profiles_fts.id" if is_fts_active else ""

        # 4. Count SQL
        count_sql = f"SELECT COUNT(*) as total FROM profiles {join_clause}{where_clause};"
        count_params = list(params)

        # 5. Sorting
        order = "ASC" if str(sort_order).lower() == "asc" else "DESC"
        if sort_by == "experience":
            sort_clause = f"ORDER BY (profiles.inferred_years_experience IS NULL), profiles.inferred_years_experience {order}"
        elif sort_by == "salary":
            sort_clause = f"ORDER BY (profiles.salary_max IS NULL), profiles.salary_max {order}"
        elif sort_by == "name":
            sort_clause = f"ORDER BY profiles.full_name COLLATE NOCASE {order}"
        elif is_fts_active:
            # BM25 ranking: lower score = more relevant in SQLite FTS5
            sort_clause = "ORDER BY relevance_rank ASC"
        else:
            sort_clause = "ORDER BY profiles.id ASC"

        sort_clause += ", profiles.id ASC"

        # 6. Pagination
        offset = max(0, (page - 1) * limit)
        limit_clause = "LIMIT ? OFFSET ?"
        select_params = list(params) + [limit, offset]

        # 7. Select projection with FTS highlights
        if is_fts_active:
            select_fields = """
                profiles.*,
                bm25(profiles_fts, 5.0, 3.5, 2.5, 2.5, 1.5, 1.5, 1.5, 1.0) AS relevance_rank,
                highlight(profiles_fts, 1, '<mark>', '</mark>') AS hl_full_name,
                highlight(profiles_fts, 2, '<mark>', '</mark>') AS hl_primary_job_title,
                highlight(profiles_fts, 3, '<mark>', '</mark>') AS hl_primary_company_name,
                highlight(profiles_fts, 4, '<mark>', '</mark>') AS hl_skills,
                snippet(profiles_fts, 5, '<mark>', '</mark>', '...', 15) AS hl_summary,
                snippet(profiles_fts, 6, '<mark>', '</mark>', '...', 15) AS hl_experiences,
                snippet(profiles_fts, 7, '<mark>', '</mark>', '...', 15) AS hl_education
            """
        else:
            select_fields = """
                profiles.*,
                0.0 AS relevance_rank,
                profiles.full_name AS hl_full_name,
                profiles.primary_job_title AS hl_primary_job_title,
                profiles.primary_company_name AS hl_primary_company_name,
                profiles.skills_json AS hl_skills,
                NULL AS hl_summary,
                NULL AS hl_experiences,
                NULL AS hl_education
            """

        select_sql = f"""
            SELECT {select_fields}
            FROM profiles {join_clause}
            {where_clause}
            {sort_clause}
            {limit_clause};
        """

        return select_sql, select_params, count_sql, count_params, is_fts_active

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
        """Execute full-text and filtered search against SQLite FTS5."""
        start_time = time.perf_counter()
        select_sql, select_params, count_sql, count_params, is_fts_active = self.build_search_query(
            query=query,
            filters=filters,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            limit=limit,
        )

        with self.get_connection() as conn:
            cursor = conn.cursor()

            # 1. Total items count
            cursor.execute(count_sql, count_params)
            total_items = cursor.fetchone()["total"]
            total_pages = (total_items + limit - 1) // limit if limit > 0 else 1

            # 2. Results fetch
            cursor.execute(select_sql, select_params)
            rows = cursor.fetchall()

            results: List[ProfileSummaryResponse] = []
            for row in rows:
                highlights: Dict[str, List[str]] = {}
                if is_fts_active:
                    hl_name = row["hl_full_name"]
                    if hl_name and "<mark>" in hl_name:
                        highlights["full_name"] = [hl_name]

                    hl_title = row["hl_primary_job_title"]
                    if hl_title and "<mark>" in hl_title:
                        highlights["primary_job_title"] = [hl_title]

                    hl_company = row["hl_primary_company_name"]
                    if hl_company and "<mark>" in hl_company:
                        highlights["primary_company_name"] = [hl_company]

                    hl_skills = row["hl_skills"]
                    if hl_skills and "<mark>" in hl_skills:
                        matched_skills = [s.strip() for s in hl_skills.split(" ") if "<mark>" in s] or [
                            hl_skills
                        ]
                        highlights["skills"] = matched_skills

                    hl_summary = row["hl_summary"]
                    if hl_summary and "<mark>" in hl_summary:
                        highlights["summary"] = [hl_summary]

                    hl_exp = row["hl_experiences"]
                    if hl_exp and "<mark>" in hl_exp:
                        highlights["experiences.title"] = [hl_exp]

                    hl_edu = row["hl_education"]
                    if hl_edu and "<mark>" in hl_edu:
                        highlights["education.school_name"] = [hl_edu]

                skills_list = json.loads(row["skills_json"] or "[]")
                summary = ProfileSummaryResponse(
                    id=str(row["id"]),
                    fullName=row["full_name"],
                    primaryJobTitle=row["primary_job_title"],
                    primaryCompanyName=row["primary_company_name"],
                    primaryCompanyIndustry=row["primary_company_industry"],
                    location=LocationInfo.model_validate(
                        {
                            "formatted": row["formatted_location"] or "Unknown",
                            "country": row["country"],
                            "region": row["region"],
                            "locality": row["locality"],
                        }
                    ),
                    inferredYearsExperience=row["inferred_years_experience"],
                    inferredSalaryRange=row["inferred_salary_range"],
                    skills=skills_list[:8],
                    highlights=highlights if highlights else None,
                )
                results.append(summary)

        # 3. Dynamic Facet Calculation
        facets_data = None
        if include_facets:
            facets_resp = self.get_facets(query=query, filters=filters)
            facets_data = facets_resp.facets

        duration_ms = (time.perf_counter() - start_time) * 1000.0
        exec_ms = round(duration_ms, 2)

        from app.core.telemetry import telemetry

        telemetry.record_query("database", exec_ms)

        logger.info(
            "SQLite search completed in %.2fms (hits=%d, page=%d)",
            exec_ms,
            total_items,
            page,
            extra={
                "event": "query_executed",
                "engine": "database",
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
                engine="database",
                executionTimeMs=exec_ms,
                fallbackUsed=False,
            ),
            facets=facets_data,
        )

    def _build_filtered_cte(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        exclude_filter_keys: Optional[List[str]] = None,
    ) -> Tuple[str, List[Any]]:
        """Construct dimension-specific CTE excluding specified filters for disjunctive faceting."""
        effective_filters = dict(filters) if filters else {}
        if exclude_filter_keys:
            for k in exclude_filter_keys:
                effective_filters.pop(k, None)

        where_clause, params, is_fts_active = self._build_where_clause(
            query=query,
            filters=effective_filters,
        )
        join_clause = "JOIN profiles_fts ON profiles.id = profiles_fts.id" if is_fts_active else ""

        cte = f"""
            WITH filtered AS (
                SELECT profiles.*
                FROM profiles {join_clause}
                {where_clause}
            )
        """
        return cte, params

    def get_facets(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
    ) -> FacetsResponse:
        """
        Calculate dynamic faceted aggregations in SQL matching the search criteria.
        Uses disjunctive faceting: each dimension excludes its own active filter so that
        alternative options and accurate multi-select counts remain visible and stable.
        """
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

        with self.get_connection() as conn:
            cursor = conn.cursor()

            # 1. Industries
            cte_ind, params_ind = self._build_filtered_cte(query, filters, ["industry"])
            cursor.execute(
                f"""
                {cte_ind}
                SELECT primary_company_industry AS facet_key, COUNT(*) AS count
                FROM filtered
                WHERE primary_company_industry IS NOT NULL AND trim(primary_company_industry) != ''
                GROUP BY primary_company_industry
                ORDER BY count DESC
                LIMIT 15;
                """,
                params_ind,
            )
            industries = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip()
                and not str(r["facet_key"]).startswith("{")
                and not str(r["facet_key"]).startswith("[")
            ]

            # 2. Countries
            cte_country, params_country = self._build_filtered_cte(query, filters, ["country"])
            cursor.execute(
                f"""
                {cte_country}
                SELECT country AS facet_key, COUNT(*) AS count
                FROM filtered
                WHERE country IS NOT NULL AND trim(country) != ''
                GROUP BY country
                ORDER BY count DESC
                LIMIT 15;
                """,
                params_country,
            )
            countries = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip()
                and not str(r["facet_key"]).startswith("{")
                and not str(r["facet_key"]).startswith("[")
            ]

            # 3. Experience Tiers
            cte_exp, params_exp = self._build_filtered_cte(
                query,
                filters,
                [
                    "experience_tier",
                    "experienceTier",
                    "min_experience",
                    "max_experience",
                    "years_experience_min",
                    "years_experience_max",
                    "minExperience",
                    "maxExperience",
                ],
            )
            cursor.execute(
                f"""
                {cte_exp}
                SELECT experience_tier AS facet_key, COUNT(*) AS count
                FROM filtered
                WHERE experience_tier IS NOT NULL AND trim(experience_tier) != ''
                GROUP BY experience_tier
                ORDER BY count DESC
                LIMIT 5;
                """,
                params_exp,
            )
            experience_tiers = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip()
            ]

            # 4. Job Levels
            cte_lvl, params_lvl = self._build_filtered_cte(query, filters, [])
            cursor.execute(
                f"""
                {cte_lvl}
                SELECT value AS facet_key, COUNT(DISTINCT filtered.id) AS count
                FROM filtered, json_each(filtered.job_levels_json)
                WHERE value IS NOT NULL AND trim(value) != ''
                GROUP BY value
                ORDER BY count DESC
                LIMIT 10;
                """,
                params_lvl,
            )
            job_levels = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip()
                and not str(r["facet_key"]).startswith("{")
                and not str(r["facet_key"]).startswith("[")
            ]

            # 5. Skills
            cte_sk, params_sk = self._build_filtered_cte(query, filters, [])
            selected_skills = filters.get("skills") if filters else []
            if isinstance(selected_skills, str):
                selected_skills = [s.strip() for s in selected_skills.split(",") if s.strip()]
            order_by_skills = "ORDER BY count DESC"
            if selected_skills:
                # Prioritize selected skills in ORDER BY using safe parameterized placeholders
                placeholders = ",".join("LOWER(?)" for _ in selected_skills)
                order_by_skills = f"ORDER BY (CASE WHEN LOWER(value) IN ({placeholders}) THEN 1 ELSE 0 END) DESC, count DESC"
                params_sk.extend(selected_skills)

            cursor.execute(
                f"""
                {cte_sk}
                SELECT LOWER(value) AS facet_key, COUNT(DISTINCT filtered.id) AS count
                FROM filtered, json_each(filtered.skills_json)
                WHERE value IS NOT NULL AND trim(value) != ''
                  AND value NOT LIKE '{{%' AND value NOT LIKE '[%'
                  AND length(value) < 60
                GROUP BY LOWER(value)
                {order_by_skills}
                LIMIT 25;
                """,
                params_sk,
            )
            skills = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if (
                    str(r["facet_key"]).strip().strip("'\"")
                    and str(r["facet_key"]).strip().strip("'\"") not in loc_stop_words
                    and not str(r["facet_key"]).startswith("{")
                    and not str(r["facet_key"]).startswith("[")
                )
            ]

            # 6. Job Titles
            cte_jt, params_jt = self._build_filtered_cte(query, filters, ["job_title", "jobTitle"])
            selected_job_title = filters.get("job_title") or filters.get("jobTitle") if filters else None
            order_by_jt = "ORDER BY count DESC"
            if selected_job_title:
                order_by_jt = "ORDER BY (CASE WHEN LOWER(primary_job_title) = LOWER(?) THEN 1 ELSE 0 END) DESC, count DESC"
                params_jt.append(str(selected_job_title))

            cursor.execute(
                f"""
                {cte_jt}
                SELECT primary_job_title AS facet_key, COUNT(*) AS count
                FROM filtered
                WHERE primary_job_title IS NOT NULL AND trim(primary_job_title) != ''
                  AND primary_job_title NOT LIKE '{{%' AND primary_job_title NOT LIKE '[%'
                  AND primary_job_title != '[]'
                GROUP BY primary_job_title
                {order_by_jt}
                LIMIT 25;
                """,
                params_jt,
            )
            job_titles = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip() != "[]"
                and not str(r["facet_key"]).startswith("{")
                and not str(r["facet_key"]).startswith("[")
            ]

            # 7. Companies
            cte_co, params_co = self._build_filtered_cte(query, filters, ["company"])
            selected_company = filters.get("company") if filters else None
            order_by_co = "ORDER BY count DESC"
            if selected_company:
                order_by_co = "ORDER BY (CASE WHEN LOWER(primary_company_name) = LOWER(?) THEN 1 ELSE 0 END) DESC, count DESC"
                params_co.append(str(selected_company))

            cursor.execute(
                f"""
                {cte_co}
                SELECT primary_company_name AS facet_key, COUNT(*) AS count
                FROM filtered
                WHERE primary_company_name IS NOT NULL AND trim(primary_company_name) != ''
                  AND primary_company_name NOT LIKE '{{%' AND primary_company_name NOT LIKE '[%'
                  AND primary_company_name != '[]'
                GROUP BY primary_company_name
                {order_by_co}
                LIMIT 25;
                """,
                params_co,
            )
            companies = [
                FacetBucket(key=str(r["facet_key"]).strip().strip("'\""), count=int(r["count"]))
                for r in cursor.fetchall()
                if str(r["facet_key"]).strip() != "[]"
                and not str(r["facet_key"]).startswith("{")
                and not str(r["facet_key"]).startswith("[")
            ]

        return FacetsResponse(
            facets=FacetsData(
                industries=industries,
                skills=skills,
                countries=countries,
                jobLevels=job_levels,
                experienceTiers=experience_tiers,
                jobTitles=job_titles,
                companies=companies,
            )
        )

    def autocomplete(
        self,
        prefix: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Return typeahead autocomplete suggestions querying indexed profile entities."""
        cleaned = prefix.strip().lower()
        if not cleaned:
            return []

        like_param = cleaned.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"
        suggestions: List[Dict[str, Any]] = []
        seen_texts = set()

        with self.get_connection() as conn:
            cursor = conn.cursor()

            # 1. People
            cursor.execute(
                "SELECT id, full_name FROM profiles WHERE full_name LIKE ? ESCAPE '!' ORDER BY full_name LIMIT ?;",
                (like_param, limit),
            )
            for row in cursor.fetchall():
                name = row["full_name"]
                if name.lower() not in seen_texts:
                    seen_texts.add(name.lower())
                    suggestions.append({"text": name, "category": "People", "id": str(row["id"])})

            # 2. Job Titles
            if len(suggestions) < limit:
                cursor.execute(
                    "SELECT MIN(id) AS id, primary_job_title FROM profiles WHERE primary_job_title LIKE ? ESCAPE '!' GROUP BY primary_job_title ORDER BY primary_job_title LIMIT ?;",
                    (like_param, limit - len(suggestions)),
                )
                for row in cursor.fetchall():
                    title = row["primary_job_title"]
                    if title and title.lower() not in seen_texts:
                        seen_texts.add(title.lower())
                        suggestions.append({"text": title, "category": "Job Titles", "id": str(row["id"])})

            # 3. Companies
            if len(suggestions) < limit:
                cursor.execute(
                    "SELECT MIN(id) AS id, primary_company_name FROM profiles WHERE primary_company_name LIKE ? ESCAPE '!' GROUP BY primary_company_name ORDER BY primary_company_name LIMIT ?;",
                    (like_param, limit - len(suggestions)),
                )
                for row in cursor.fetchall():
                    company = row["primary_company_name"]
                    if company and company.lower() not in seen_texts:
                        seen_texts.add(company.lower())
                        suggestions.append({"text": company, "category": "Companies", "id": str(row["id"])})

            # 4. Skills
            if len(suggestions) < limit:
                cursor.execute(
                    """
                    SELECT MIN(profiles.id) AS id, value FROM profiles, json_each(profiles.skills_json)
                    WHERE value LIKE ? ESCAPE '!'
                    GROUP BY value ORDER BY value LIMIT ?;
                    """,
                    (like_param, limit - len(suggestions)),
                )
                for row in cursor.fetchall():
                    skill = row["value"]
                    if skill and skill.lower() not in seen_texts:
                        seen_texts.add(skill.lower())
                        suggestions.append({"text": skill, "category": "Skills", "id": str(row["id"])})

        return suggestions[:limit]

    def get_profile(self, profile_id: str) -> Optional[CanonicalProfile]:
        """
        Retrieve a single canonical profile by id from SQLite.

        Returns:
            CanonicalProfile if found, or None.
        """
        if not profile_id:
            return None

        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT profile_json FROM profiles WHERE id = ?;", (profile_id,))
                row = cursor.fetchone()
                if row and row["profile_json"]:
                    return CanonicalProfile.model_validate_json(row["profile_json"])
        except Exception as err:
            if self.read_only:
                raise
            logger.debug("Failed to retrieve profile from SQLite: %s", err)

        return None

    def count_profiles(self) -> int:
        """Return the total number of profiles stored in SQLite."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT count(*) as cnt FROM profiles;")
                row = cursor.fetchone()
                return int(row["cnt"]) if row else 0
        except Exception as err:
            logger.debug("Failed to count profiles in SQLite: %s", err)
            return 0


# Alias for database search service compatibility
DatabaseSearchService = SqliteSearchService
