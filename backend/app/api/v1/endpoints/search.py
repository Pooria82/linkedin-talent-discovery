"""
Search and facets API endpoints.

Exposes:
- GET /api/v1/search: Full-text search with faceted filtering, multi-field highlights,
  sorting, pagination, and transparent dual-engine switching.
- GET /api/v1/facets: Contextual filter distribution aggregations for UI sidebars.

Documentation references:
- FastAPI Query Parameters: https://fastapi.tiangolo.com/tutorial/query-params/
- FastAPI Header Parameters: https://fastapi.tiangolo.com/tutorial/header-params/
"""

from typing import Any, Dict, Optional
from fastapi import APIRouter, Header, Query

from app.models.profile import FacetsResponse, SearchResponse
from app.services.search.strategy import search_manager

router = APIRouter()


def build_filter_dict(
    skills: Optional[str] = None,
    job_title: Optional[str] = None,
    company: Optional[str] = None,
    industry: Optional[str] = None,
    country: Optional[str] = None,
    locality: Optional[str] = None,
    min_experience: Optional[float] = None,
    max_experience: Optional[float] = None,
    salary_min: Optional[float] = None,
    salary_max: Optional[float] = None,
    gender: Optional[str] = None,
    experience_tier: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    radius_km: Optional[float] = None,
) -> Dict[str, Any]:
    """Assemble structured query filter dictionary from request parameters."""
    filters: Dict[str, Any] = {}

    if skills:
        parsed_skills = [s.strip() for s in skills.split(",") if s.strip()]
        if parsed_skills:
            filters["skills"] = parsed_skills

    if job_title:
        filters["job_title"] = job_title.strip()

    if company:
        filters["company"] = company.strip()

    if industry:
        filters["industry"] = industry.strip()

    if country:
        filters["country"] = country.strip()

    if locality:
        filters["locality"] = locality.strip()

    if min_experience is not None:
        filters["min_experience"] = min_experience

    if max_experience is not None:
        filters["max_experience"] = max_experience

    if salary_min is not None:
        filters["salary_min"] = salary_min

    if salary_max is not None:
        filters["salary_max"] = salary_max

    if gender:
        filters["gender"] = gender.strip()

    if experience_tier:
        filters["experience_tier"] = experience_tier.strip()

    if lat is not None and lon is not None:
        filters["location"] = {
            "lat": lat,
            "lon": lon,
            "radius_km": radius_km if radius_km is not None else 50.0,
        }

    return filters


@router.get(
    "/search",
    response_model=SearchResponse,
    summary="Search Profiles",
    description="Full-text and faceted search across profiles with highlights, pagination, and sorting.",
)
async def search_profiles(
    q: Optional[str] = Query(None, description="Full-text search keyword"),
    skills: Optional[str] = Query(None, description="Comma-separated skill names (e.g. 'Python,Docker')"),
    job_title: Optional[str] = Query(None, alias="jobTitle", description="Primary or historical job title"),
    company: Optional[str] = Query(None, description="Company name filter"),
    industry: Optional[str] = Query(None, description="Industry sector filter"),
    country: Optional[str] = Query(None, description="Country filter"),
    locality: Optional[str] = Query(None, description="City / locality filter"),
    min_experience: Optional[float] = Query(None, alias="minExperience", ge=0, description="Minimum experience years"),
    max_experience: Optional[float] = Query(None, alias="maxExperience", ge=0, description="Maximum experience years"),
    salary_min: Optional[float] = Query(None, alias="salaryMin", ge=0, description="Minimum inferred salary"),
    salary_max: Optional[float] = Query(None, alias="salaryMax", ge=0, description="Maximum inferred salary"),
    gender: Optional[str] = Query(None, description="Gender filter"),
    experience_tier: Optional[str] = Query(None, alias="experienceTier", description="Experience tier (junior, mid, senior, lead, executive)"),
    lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitude for geo-distance search"),
    lon: Optional[float] = Query(None, ge=-180, le=180, description="Longitude for geo-distance search"),
    radius_km: Optional[float] = Query(None, alias="radiusKm", gt=0, description="Radius in kilometers"),
    sort_by: Optional[str] = Query("relevance", alias="sortBy", pattern="^(relevance|experience|salary|name)$"),
    sort_order: Optional[str] = Query("desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(20, ge=1, le=100, description="Page size limit (1-100)"),
    include_facets: bool = Query(True, alias="includeFacets", description="Whether to include aggregations"),
    engine: Optional[str] = Query(None, description="Engine override: elasticsearch, database, or auto"),
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine", description="Engine override header"),
) -> SearchResponse:
    """Execute profile search with specified query, filters, sorting, and pagination."""
    filters = build_filter_dict(
        skills=skills,
        job_title=job_title,
        company=company,
        industry=industry,
        country=country,
        locality=locality,
        min_experience=min_experience,
        max_experience=max_experience,
        salary_min=salary_min,
        salary_max=salary_max,
        gender=gender,
        experience_tier=experience_tier,
        lat=lat,
        lon=lon,
        radius_km=radius_km,
    )

    effective_engine = x_search_engine or engine

    return search_manager.search(
        query=q,
        filters=filters,
        page=page,
        limit=limit,
        sort_by=sort_by,
        sort_order=sort_order,
        include_facets=include_facets,
        engine=effective_engine,
    )


@router.get(
    "/facets",
    response_model=FacetsResponse,
    summary="Get Filter Facets",
    description="Retrieve dynamic aggregation distributions and counts for sidebar filters.",
)
async def get_filter_facets(
    q: Optional[str] = Query(None, description="Full-text search keyword"),
    skills: Optional[str] = Query(None, description="Comma-separated skill names"),
    job_title: Optional[str] = Query(None, alias="jobTitle", description="Job title filter"),
    company: Optional[str] = Query(None, description="Company name filter"),
    industry: Optional[str] = Query(None, description="Industry sector filter"),
    country: Optional[str] = Query(None, description="Country filter"),
    locality: Optional[str] = Query(None, description="City / locality filter"),
    min_experience: Optional[float] = Query(None, alias="minExperience", ge=0),
    max_experience: Optional[float] = Query(None, alias="maxExperience", ge=0),
    salary_min: Optional[float] = Query(None, alias="salaryMin", ge=0),
    salary_max: Optional[float] = Query(None, alias="salaryMax", ge=0),
    gender: Optional[str] = Query(None),
    experience_tier: Optional[str] = Query(None, alias="experienceTier"),
    lat: Optional[float] = Query(None, ge=-90, le=90),
    lon: Optional[float] = Query(None, ge=-180, le=180),
    radius_km: Optional[float] = Query(None, alias="radiusKm", gt=0),
    engine: Optional[str] = Query(None, description="Engine override: elasticsearch, database, or auto"),
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine", description="Engine override header"),
) -> FacetsResponse:
    """Compute and return facet counts matching current query parameters."""
    filters = build_filter_dict(
        skills=skills,
        job_title=job_title,
        company=company,
        industry=industry,
        country=country,
        locality=locality,
        min_experience=min_experience,
        max_experience=max_experience,
        salary_min=salary_min,
        salary_max=salary_max,
        gender=gender,
        experience_tier=experience_tier,
        lat=lat,
        lon=lon,
        radius_km=radius_km,
    )

    effective_engine = x_search_engine or engine

    return search_manager.get_facets(
        query=q,
        filters=filters,
        engine=effective_engine,
    )
