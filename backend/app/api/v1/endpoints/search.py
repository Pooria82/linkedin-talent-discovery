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

from app.core.security import sanitize_text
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
    """Assemble and sanitize structured query filter dictionary from request parameters."""
    filters: Dict[str, Any] = {}

    if skills:
        cleaned_skills = sanitize_text(skills, max_len=500)
        if cleaned_skills:
            parsed = [s.strip() for s in cleaned_skills.split(",") if s.strip()]
            if parsed:
                filters["skills"] = parsed

    cleaned_title = sanitize_text(job_title, max_len=150)
    if cleaned_title:
        filters["job_title"] = cleaned_title

    cleaned_company = sanitize_text(company, max_len=150)
    if cleaned_company:
        filters["company"] = cleaned_company

    cleaned_industry = sanitize_text(industry, max_len=150)
    if cleaned_industry:
        filters["industry"] = cleaned_industry

    cleaned_country = sanitize_text(country, max_len=100)
    if cleaned_country:
        filters["country"] = cleaned_country

    cleaned_locality = sanitize_text(locality, max_len=100)
    if cleaned_locality:
        filters["locality"] = cleaned_locality

    if min_experience is not None:
        filters["min_experience"] = min_experience
        filters["years_experience_min"] = min_experience

    if max_experience is not None:
        filters["max_experience"] = max_experience
        filters["years_experience_max"] = max_experience

    if salary_min is not None:
        filters["salary_min"] = salary_min

    if salary_max is not None:
        filters["salary_max"] = salary_max

    cleaned_gender = sanitize_text(gender, max_len=50)
    if cleaned_gender:
        filters["gender"] = cleaned_gender

    cleaned_tier = sanitize_text(experience_tier, max_len=100)
    if cleaned_tier:
        filters["experience_tier"] = cleaned_tier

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
    q: Optional[str] = Query(None, max_length=250, description="Full-text search keyword"),
    skills: Optional[str] = Query(None, max_length=500, description="Comma-separated skill names (e.g. 'Python,Docker')"),
    job_title: Optional[str] = Query(None, alias="jobTitle", max_length=150, description="Primary or historical job title"),
    job_title_alt: Optional[str] = Query(None, alias="job_title", max_length=150, description="Job title alternative alias"),
    company: Optional[str] = Query(None, max_length=150, description="Company name filter"),
    industry: Optional[str] = Query(None, max_length=150, description="Industry sector filter"),
    country: Optional[str] = Query(None, max_length=100, description="Country filter"),
    locality: Optional[str] = Query(None, max_length=100, description="City / locality filter"),
    min_experience: Optional[float] = Query(None, alias="minExperience", ge=0, description="Minimum experience years"),
    min_experience_alt: Optional[float] = Query(None, alias="min_experience", ge=0, description="Minimum experience years alternative"),
    max_experience: Optional[float] = Query(None, alias="maxExperience", ge=0, description="Maximum experience years"),
    max_experience_alt: Optional[float] = Query(None, alias="max_experience", ge=0, description="Maximum experience years alternative"),
    salary_min: Optional[float] = Query(None, alias="salaryMin", ge=0, description="Minimum inferred salary"),
    salary_min_alt: Optional[float] = Query(None, alias="salary_min", ge=0, description="Minimum inferred salary alternative"),
    salary_max: Optional[float] = Query(None, alias="salaryMax", ge=0, description="Maximum inferred salary"),
    salary_max_alt: Optional[float] = Query(None, alias="salary_max", ge=0, description="Maximum inferred salary alternative"),
    gender: Optional[str] = Query(None, max_length=50, description="Gender filter"),
    experience_tier: Optional[str] = Query(None, alias="experienceTier", max_length=100, description="Experience tier"),
    experience_tier_alt: Optional[str] = Query(None, alias="experience_tier", max_length=100, description="Experience tier alternative alias"),
    lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitude for geo-distance search"),
    lon: Optional[float] = Query(None, ge=-180, le=180, description="Longitude for geo-distance search"),
    radius_km: Optional[float] = Query(None, alias="radiusKm", gt=0, description="Radius in kilometers"),
    sort_by: Optional[str] = Query("relevance", alias="sortBy", pattern="^(relevance|experience|salary|name)$"),
    sort_order: Optional[str] = Query("desc", alias="sortOrder", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(20, ge=1, le=100, description="Page size limit (1-100)"),
    include_facets: bool = Query(True, alias="includeFacets", description="Whether to include aggregations"),
    engine: Optional[str] = Query(None, max_length=50, description="Engine override: elasticsearch, database, or auto"),
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine", max_length=50, description="Engine override header"),
) -> SearchResponse:
    """Execute profile search with specified query, filters, sorting, and pagination."""
    sanitized_q = sanitize_text(q, max_len=250)

    effective_job_title = job_title or job_title_alt
    effective_min_exp = min_experience if min_experience is not None else min_experience_alt
    effective_max_exp = max_experience if max_experience is not None else max_experience_alt
    effective_salary_min = salary_min if salary_min is not None else salary_min_alt
    effective_salary_max = salary_max if salary_max is not None else salary_max_alt
    effective_exp_tier = experience_tier or experience_tier_alt

    filters = build_filter_dict(
        skills=skills,
        job_title=effective_job_title,
        company=company,
        industry=industry,
        country=country,
        locality=locality,
        min_experience=effective_min_exp,
        max_experience=effective_max_exp,
        salary_min=effective_salary_min,
        salary_max=effective_salary_max,
        gender=gender,
        experience_tier=effective_exp_tier,
        lat=lat,
        lon=lon,
        radius_km=radius_km,
    )

    effective_engine = x_search_engine or engine

    return search_manager.search(
        query=sanitized_q,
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
    q: Optional[str] = Query(None, max_length=250, description="Full-text search keyword"),
    skills: Optional[str] = Query(None, max_length=500, description="Comma-separated skill names"),
    job_title: Optional[str] = Query(None, alias="jobTitle", max_length=150, description="Job title filter"),
    job_title_alt: Optional[str] = Query(None, alias="job_title", max_length=150, description="Job title alternative alias"),
    company: Optional[str] = Query(None, max_length=150, description="Company name filter"),
    industry: Optional[str] = Query(None, max_length=150, description="Industry sector filter"),
    country: Optional[str] = Query(None, max_length=100, description="Country filter"),
    locality: Optional[str] = Query(None, max_length=100, description="City / locality filter"),
    min_experience: Optional[float] = Query(None, alias="minExperience", ge=0),
    min_experience_alt: Optional[float] = Query(None, alias="min_experience", ge=0),
    max_experience: Optional[float] = Query(None, alias="maxExperience", ge=0),
    max_experience_alt: Optional[float] = Query(None, alias="max_experience", ge=0),
    salary_min: Optional[float] = Query(None, alias="salaryMin", ge=0),
    salary_min_alt: Optional[float] = Query(None, alias="salary_min", ge=0),
    salary_max: Optional[float] = Query(None, alias="salaryMax", ge=0),
    salary_max_alt: Optional[float] = Query(None, alias="salary_max", ge=0),
    gender: Optional[str] = Query(None, max_length=50),
    experience_tier: Optional[str] = Query(None, alias="experienceTier", max_length=100),
    experience_tier_alt: Optional[str] = Query(None, alias="experience_tier", max_length=100),
    lat: Optional[float] = Query(None, ge=-90, le=90),
    lon: Optional[float] = Query(None, ge=-180, le=180),
    radius_km: Optional[float] = Query(None, alias="radiusKm", gt=0),
    engine: Optional[str] = Query(None, max_length=50, description="Engine override: elasticsearch, database, or auto"),
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine", max_length=50, description="Engine override header"),
) -> FacetsResponse:
    """Compute and return facet counts matching current query parameters."""
    sanitized_q = sanitize_text(q, max_len=250)

    effective_job_title = job_title or job_title_alt
    effective_min_exp = min_experience if min_experience is not None else min_experience_alt
    effective_max_exp = max_experience if max_experience is not None else max_experience_alt
    effective_salary_min = salary_min if salary_min is not None else salary_min_alt
    effective_salary_max = salary_max if salary_max is not None else salary_max_alt
    effective_exp_tier = experience_tier or experience_tier_alt

    filters = build_filter_dict(
        skills=skills,
        job_title=effective_job_title,
        company=company,
        industry=industry,
        country=country,
        locality=locality,
        min_experience=effective_min_exp,
        max_experience=effective_max_exp,
        salary_min=effective_salary_min,
        salary_max=effective_salary_max,
        gender=gender,
        experience_tier=effective_exp_tier,
        lat=lat,
        lon=lon,
        radius_km=radius_km,
    )

    effective_engine = x_search_engine or engine

    return search_manager.get_facets(
        query=sanitized_q,
        filters=filters,
        engine=effective_engine,
    )
