import { useState, useEffect, useCallback } from 'react';
import type { SearchResponse } from '../types';
import { fetchHealth, searchProfiles } from '../api/client';
import { useWorkspace } from './useWorkspace';

export const useSearch = () => {
  const workspace = useWorkspace();
  const { debouncedQuery, query, filters, missing, updateFilters } = workspace;
  const [apiOnline, setOnline] = useState<boolean | null>(null);
  const [engine, setEngine] = useState<'elasticsearch' | 'database'>('database');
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

  const refetch = useCallback(() => setRetry((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry is a manual refresh trigger.
  useEffect(() => {
    const controller = new AbortController();
    const check = () =>
      fetchHealth(controller.signal)
        .then(({ services }) => {
          if (controller.signal.aborted) return;
          setOnline(true);
          setCapabilities({
            demo: services.demo === true,
            allowContacts: services.demo === false,
            ingest: services.ingest === true,
            disabled: services.elasticsearch?.status === 'disabled',
          });
          setIsElasticHealthy(services.elasticsearch?.status === 'healthy');
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setIsElasticHealthy(false);
            setOnline(false);
          }
        });
    void check();
    const offline = () => setOnline(false);
    window.addEventListener('offline', offline);
    window.addEventListener('online', check);
    window.addEventListener('focus', check);
    return () => {
      controller.abort();
      window.removeEventListener('online', check);
      window.removeEventListener('offline', offline);
      window.removeEventListener('focus', check);
    };
  }, [retry]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry is a manual refresh trigger.
  useEffect(() => {
    if (missing) {
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    searchProfiles({ ...filters, q: debouncedQuery }, engine, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.data) || !data.pagination || !data.meta)
          throw new Error('Invalid search response. Please retry.');
        if (filters.page > Math.max(1, data.pagination.totalPages)) updateFilters({ page: 1 }, true);
        else setResponse(data);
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
  }, [debouncedQuery, filters, engine, retry, missing, updateFilters]);

  return {
    ...workspace,
    engine,
    setEngine,
    apiOnline,
    response,
    facets: response?.facets,
    isLoading: isLoading || query !== debouncedQuery,
    error,
    capabilities,
    isElasticHealthy,
    refetch,
  };
};
