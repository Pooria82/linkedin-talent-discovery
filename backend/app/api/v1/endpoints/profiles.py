"""
Profile detail endpoint.

Exposes:
- GET /api/v1/profiles/{id}: Retrieve comprehensive canonical details for a single profile.

Documentation references:
- FastAPI Path Parameters: https://fastapi.tiangolo.com/tutorial/path-params/
"""

from typing import Optional
from fastapi import APIRouter, Header, HTTPException, Path, Query, status

from app.models.profile import CanonicalProfile
from app.services.search.strategy import search_manager

router = APIRouter()


@router.get(
    "/profiles/{id}",
    response_model=CanonicalProfile,
    summary="Get Profile Details",
    description="Retrieve the complete canonical profile data by unique identifier.",
    responses={
        404: {
            "description": "Profile not found",
            "content": {
                "application/json": {
                    "example": {
                        "error": {
                            "code": "NOT_FOUND",
                            "message": "Profile with id 'user_123' was not found.",
                            "details": None,
                        }
                    }
                }
            },
        }
    },
)
async def get_profile_by_id(
    id: str = Path(..., description="Unique profile identifier"),
    engine: Optional[str] = Query(None, description="Engine override: elasticsearch, database, or auto"),
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine", description="Engine override header"),
) -> CanonicalProfile:
    """Retrieve full canonical profile by ID with fallback support."""
    effective_engine = x_search_engine or engine
    profile = search_manager.get_profile(id, engine=effective_engine)

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Profile with id '{id}' was not found.",
        )

    return profile
