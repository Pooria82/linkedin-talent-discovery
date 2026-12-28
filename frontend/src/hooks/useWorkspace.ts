import { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaults,
  parseWorkspace,
  workspaceURL,
  discoveryPaths,
  profileId,
  profilePath,
  type Workspace,
} from '../routes';
import type { SearchParams } from '../api/client';
import type { ProfileSummary, ViewMode } from '../types';

function read() {
  const state = parseWorkspace(new URL(window.location.href));
  if (!discoveryPaths.includes(state.path) && state.path !== '/shortlist' && !profileId(state.path))
    return { ...state, q: '', filters: defaults, view: 'list' as const };
  return state;
}
function showResults() {
  document.getElementById('results')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

export function useWorkspace() {
  const [current, render] = useState(read);
  const latest = useRef(current);
  const [query, setQuery] = useState(current.q);
  const [summary, setSummary] = useState<ProfileSummary>();
  const [underlay, setUnderlay] = useState(!!history.state?.shortlist);
  const { path, filters, q, view } = current;
  const id = profileId(path);
  const review = path === '/shortlist' || (!!id && underlay);
  const missing = !id && !review && !discoveryPaths.includes(path);
  const navigate = useCallback(
    (patch: Partial<Workspace>, replace = false, layer?: string, shortlist = false) => {
      const next = { ...latest.current, ...patch };
      const url = workspaceURL(next);
      if (url !== location.pathname + location.search || location.hash) {
        const state = { layer, shortlist };
        if (replace) history.replaceState(state, '', url);
        else history.pushState(state, '', url);
      }
      latest.current = next;
      render(next);
      setUnderlay(shortlist);
      if (patch.q !== undefined) setQuery(next.q);
    },
    [],
  );
  useEffect(() => {
    function restore() {
      const next = read();
      const prev = latest.current;
      // Closing a layer should preserve results and the control that opened it.
      if (workspaceURL({ ...next, path: '/' }) === workspaceURL({ ...prev, path: '/' }))
        next.filters = prev.filters;
      latest.current = next;
      setQuery(next.q);
      render(next);
      setUnderlay(!!history.state?.shortlist);
    }
    const at = latest.current;
    if (discoveryPaths.includes(at.path) || at.path === '/shortlist' || profileId(at.path))
      history.replaceState(history.state, '', workspaceURL(at) + location.hash);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const updateFilters = useCallback(
    (change: Partial<SearchParams>, replace = false) => {
      const prev = latest.current;
      if (!document.querySelector('dialog[open]') && window.scrollY > 100) window.scrollTo({ top: 0 });
      navigate(
        { filters: { ...prev.filters, ...change, sortBy: change.sortBy ?? prev.filters.sortBy } },
        replace,
        history.state?.layer,
        !!history.state?.shortlist,
      );
    },
    [navigate],
  );
  const submitQuery = useCallback(
    (text: string) => {
      const prev = latest.current;
      if (prev.q === text) {
        setQuery(text);
        return;
      }
      navigate({ q: text, filters: { ...prev.filters, page: 1 } });
    },
    [navigate],
  );
  useEffect(() => {
    if (query === q || missing || id || review) return;
    const timer = window.setTimeout(() => submitQuery(query), 240);
    return () => window.clearTimeout(timer);
  }, [query, q, missing, id, review, submitQuery]);
  const discover = useCallback(
    (criteria: SearchParams = {}) => {
      const { q = '', ...f } = criteria;
      navigate({ path: '/', q, filters: { ...defaults, ...f }, view: 'list' });
      window.requestAnimationFrame(showResults);
    },
    [navigate],
  );
  const selectProfile = useCallback(
    (p: ProfileSummary) => {
      const switching = !!profileId(latest.current.path);
      setSummary(p);
      navigate({ path: profilePath(p.id) }, switching, switching ? history.state?.layer : 'profile', review);
    },
    [navigate, review],
  );
  const closeLayer = useCallback(() => {
    if (history.state?.layer) history.back();
    else navigate({ path: '/' }, true);
  }, [navigate]);
  const openShortlist = useCallback(() => navigate({ path: '/shortlist' }, false, 'shortlist'), [navigate]);
  return {
    query,
    setQuery,
    submitQuery,
    debouncedQuery: q,
    filters,
    updateFilters,
    missing,
    path,
    review,
    id,
    discover,
    shareURL: workspaceURL({ ...current, path: '/' }),
    openShortlist,
    closeLayer,
    selectedProfile: summary?.id === id ? summary : undefined,
    selectProfile,
    viewMode: view,
    setViewMode: (view: ViewMode) => navigate({ view }),
    clearAllFilters: () =>
      navigate({ filters: { ...defaults, limit: filters.limit, sortBy: filters.sortBy } }),
    handlePageChange: (page: number) => {
      updateFilters({ page });
      showResults();
    },
    handleLimitChange: (limit: number) => {
      updateFilters({ page: 1, limit });
      showResults();
    },
    handleSortChange: (sortBy: SearchParams['sortBy']) => updateFilters({ page: 1, sortBy }),
  };
}
