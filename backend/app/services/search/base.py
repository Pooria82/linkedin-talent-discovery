"""
Abstract search engine interface.

Defines the contract for primary (Elasticsearch) and fallback (SQLite FTS5) engines.

Documentation references:
- Python Abstract Base Classes: https://docs.python.org/3/library/abc.html
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Tuple

from app.models.profile import (
    CanonicalProfile,
    FacetsResponse,
    SearchResponse,
)


class BaseSearchEngine(ABC):
    """Abstract contract for search engines in the LinkedIn exploration platform."""

    @abstractmethod
    def is_healthy(self) -> bool:
        """Check if the search engine is reachable and operating properly."""
        pass

    @abstractmethod
    def create_index_if_not_exists(self) -> bool:
        """Ensure search index / schema exists."""
        pass

    @abstractmethod
    def index_profiles(self, profiles: List[CanonicalProfile]) -> Tuple[int, int]:
        """
        Bulk index canonical profiles into the search engine.

        Returns:
            Tuple of (success_count, failed_count).
        """
        pass

    @abstractmethod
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
        """Execute full-text and faceted search with pagination and sorting."""
        pass

    @abstractmethod
    def autocomplete(
        self,
        prefix: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """
        Return typeahead / autocomplete suggestions for search input.

        Returns:
            List of suggestion dicts with keys: 'text', 'category', 'id'.
        """
        pass

    @abstractmethod
    def get_facets(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
    ) -> FacetsResponse:
        """Calculate dynamic faceted aggregations."""
        pass

    @abstractmethod
    def get_profile(self, profile_id: str) -> Optional[CanonicalProfile]:
        """
        Retrieve a single canonical profile by its unique identifier.

        Returns:
            CanonicalProfile if found, or None.
        """
        pass

    @abstractmethod
    def count_profiles(self) -> int:
        """Return the total number of profiles stored/indexed in the engine."""
        pass
