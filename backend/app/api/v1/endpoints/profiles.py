"""
Profile detail endpoint.

Exposes:
- GET /api/v1/profiles/{id}: Retrieve comprehensive canonical details for a single profile.

Documentation references:
- FastAPI Path Parameters: https://fastapi.tiangolo.com/tutorial/path-params/
"""

from typing import Optional
from fastapi import APIRouter, Header, HTTPException, Path, Query, status

from app.core.config import settings
from app.core.security import validate_safe_id
from app.models.profile import CanonicalProfile
from app.services.search.strategy import search_manager

router = APIRouter()


@router.get(
    "/profiles/{id}",
    response_model=CanonicalProfile,
    summary="Get Profile Details",
    description="Retrieve the complete canonical profile data by unique identifier.",
    responses={
        400: {
            "description": "Invalid identifier or path traversal detected",
        },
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
        },
    },
)
def get_profile_by_id(
    id: str = Path(..., min_length=1, max_length=128, description="Unique profile identifier"),
    engine: Optional[str] = Query(
        None, max_length=50, description="Engine override: elasticsearch, database, or auto"
    ),
    x_search_engine: Optional[str] = Header(
        None, alias="X-Search-Engine", max_length=50, description="Engine override header"
    ),
) -> CanonicalProfile:
    """Retrieve full canonical profile by ID with input hardening and fallback support."""
    safe_id = validate_safe_id(id)

    effective_engine = x_search_engine or engine
    profile = search_manager.get_profile(safe_id, engine=effective_engine)

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found."
            if settings.DEMO_MODE
            else f"Profile with id '{safe_id}' was not found.",
        )

    if settings.DEMO_MODE:
        return profile.model_copy(
            update={
                "primary_email": None,
                "emails": [],
                "phone_numbers": [],
                "linkedin_url": None,
                "linkedin_username": None,
                "social_profiles": [],
                "search_blob": None,
            }
        )
    return profile
