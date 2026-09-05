import { useState, useEffect, useCallback, useRef } from 'react';
import { FacetsResponse, ProfileSummary, SearchResponse } from '../types';
import { fetchFacets, fetchHealth, searchProfiles, SearchParams } from '../api/client';
import { useDebounce } from './useDebounce';

export const useSearch = () => {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);

  const [engine, setEngine] = useState<'elasticsearch' | 'database'>('database');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [filters, setFilters] = useState<SearchParams>({
    page: 1,
    limit: 20,
    sortBy: 'relevance',
  });

  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [facets, setFacets] = useState<FacetsResponse['facets'] | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isHealthy, setIsHealthy] = useState(true);
  const [isElasticHealthy, setIsElasticHealthy] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<ProfileSummary | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Check health on mount
  useEffect(() => {
    fetchHealth()
      .then((res) => {
        setIsHealthy(res.status === 'healthy' || res.status === 'degraded');
        setIsElasticHealthy(res.services?.elasticsearch?.status === 'healthy');
      })
      .catch(() => {
        setIsHealthy(false);
        setIsElasticHealthy(false);
      });
  }, []);

  // Fetch search results whenever debouncedQuery, filters, or engine change
  const executeSearch = useCallback(async () => {
    // Abort previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setError(null);

    const activeParams: SearchParams = {
      ...filters,
      q: debouncedQuery,
    };

    try {
      // Parallelize search profiles and facet aggregation
      const [searchRes, facetsRes] = await Promise.allSettled([
        searchProfiles(activeParams, engine, controller.signal),
        fetchFacets(activeParams, engine, controller.signal),
      ]);

      // If aborted while in flight, discard results and do not touch state
      if (controller.signal.aborted) {
        return;
      }

      if (searchRes.status === 'fulfilled') {
        setResponse(searchRes.value);
        setError(null);
      } else {
        const isAbort =
          searchRes.reason?.name === 'AbortError' ||
          searchRes.reason?.message?.includes('aborted');
        if (!isAbort) {
          setError(searchRes.reason?.message || 'Search execution failed');
        }
      }

      if (facetsRes.status === 'fulfilled') {
        setFacets(facetsRes.value.facets);
      }
    } catch (err: any) {
      if (!controller.signal.aborted && err.name !== 'AbortError') {
        setError(err.message || 'Unable to connect to search service');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [debouncedQuery, filters, engine]);

  // Reset page to 1 when search query changes
  useEffect(() => {
    setFilters((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [debouncedQuery]);

  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  const updateFilters = useCallback((newFilters: Partial<SearchParams>) => {
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
    }));
  }, []);

  const clearAllFilters = useCallback(() => {
    setQuery('');
    setFilters({
      page: 1,
      limit: 20,
      sortBy: 'relevance',
      skills: [],
      jobTitle: undefined,
      company: undefined,
      industry: undefined,
      country: undefined,
      minExperience: undefined,
      maxExperience: undefined,
    });
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLimitChange = useCallback((limit: number) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  }, []);

  const handleSortChange = useCallback((sortBy: any) => {
    setFilters((prev) => ({ ...prev, sortBy, page: 1 }));
  }, []);

  const selectProfile = useCallback((profile: ProfileSummary | null) => {
    setSelectedProfile(profile);
    setIsDrawerOpen(!!profile);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  return {
    query,
    setQuery,
    debouncedQuery,
    engine,
    setEngine,
    viewMode,
    setViewMode,
    filters,
    updateFilters,
    clearAllFilters,
    response,
    facets,
    isLoading,
    error,
    isHealthy,
    isElasticHealthy,
    selectedProfile,
    isDrawerOpen,
    selectProfile,
    closeDrawer,
    handlePageChange,
    handleLimitChange,
    handleSortChange,
    refetch: executeSearch,
  };
};
