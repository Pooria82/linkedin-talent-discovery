import { useState, useEffect, useCallback, useRef } from 'react';
import type { ProfileSummary, SearchResponse, ViewMode } from '../types';
import { fetchHealth, searchProfiles, type SearchParams } from '../api/client';

export const useSearch = () => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    if (query === debouncedQuery) return;
    const handle = window.setTimeout(() => setDebouncedQuery(query), 240);
    return () => window.clearTimeout(handle);
  }, [query, debouncedQuery]);
  const submitQuery = useCallback((value: string) => {
    setQuery(value);
    setDebouncedQuery(value);
  }, []);

  const [engine, setEngine] = useState<'elasticsearch' | 'database'>('database');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const [filters, setFilters] = useState<SearchParams>({
    page: 1,
    limit: 20,
    sortBy: 'relevance',
  });

  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [retry, setRetry] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState({
    demo: false,
    ingest: false,
    disabled: false,
    allowContacts: false,
  });
  const [isElasticHealthy, setIsElasticHealthy] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<ProfileSummary | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const lastQuery = useRef(debouncedQuery);
  const refetch = useCallback(() => setRetry((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry is a manual refresh trigger.
  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then(({ services }) => {
        if (controller.signal.aborted) return;
        setCapabilities({
          demo: services.demo === true,
          allowContacts: services.demo === false,
          ingest: services.ingest === true,
          disabled: services.elasticsearch?.status === 'disabled',
        });
        setIsElasticHealthy(services.elasticsearch?.status === 'healthy');
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsElasticHealthy(false);
      });
    return () => controller.abort();
  }, [retry]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry is a manual refresh trigger.
  useEffect(() => {
    if (lastQuery.current !== debouncedQuery) {
      lastQuery.current = debouncedQuery;
      if (filters.page !== 1) {
        setFilters((previous) => ({ ...previous, page: 1 }));
        return;
      }
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    searchProfiles({ ...filters, q: debouncedQuery }, engine, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.data) || !data.pagination || !data.meta)
          throw new Error('Invalid search response. Please retry.');
        setResponse(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResponse(null);
        setError(
          err instanceof Error && err.name === 'Error'
            ? err.message
            : 'Could not load results. Check your connection and try again.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, filters, engine, retry]);

  const updateFilters = useCallback((newFilters: Partial<SearchParams>) => {
    if (!document.querySelector('dialog[open]') && window.scrollY > 100) window.scrollTo({ top: 0 });
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
    }));
  }, []);

  const clearAllFilters = useCallback(() => {
    setFilters((prev) => ({ page: 1, limit: prev.limit, sortBy: prev.sortBy }));
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }));
    document.getElementById('results')?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  const handleLimitChange = useCallback((limit: number) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
    document.getElementById('results')?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  const handleSortChange = useCallback((sortBy: SearchParams['sortBy']) => {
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
    submitQuery,
    debouncedQuery,
    engine,
    setEngine,
    viewMode,
    setViewMode,
    filters,
    updateFilters,
    clearAllFilters,
    response,
    facets: response?.facets,
    isLoading: isLoading || debouncedQuery !== query,
    error,
    capabilities,
    isElasticHealthy,
    selectedProfile,
    isDrawerOpen,
    selectProfile,
    closeDrawer,
    handlePageChange,
    handleLimitChange,
    handleSortChange,
    refetch,
  };
};
