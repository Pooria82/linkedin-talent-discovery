import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Dialog } from '../../components/ui/Dialog';
import { FlutedGlassCanvas } from '../../components/ui/FlutedGlassCanvas';
import { Skeleton } from '../../components/ui/Skeleton';
import type {
  Engine,
  FacetsResponse,
  ProfileSummary,
  SearchParams,
  SearchResponse,
  ViewMode,
} from '../../lib/models';
import { filterCount } from '../../lib/validations/search.validation';
import type { Selection } from '../../lib/states/shortlist.state';
import { ActiveFilters } from './components/ActiveFilters';
import { CadSelectionLeader } from './components/CadSelectionLeader';
import { type Discover, DiscoveryStage } from './components/DiscoveryStage';
import { EmptyState } from './components/EmptyState';
import { ErrorState } from './components/ErrorState';
import { FacetedSidebar } from './components/FacetedSidebar';
import { LiveOpticsStudio } from './components/LiveOpticsStudio';
import { OmniSearchBar } from './components/OmniSearchBar';
import { Pagination } from './components/Pagination';
import { ProfileCard } from './components/ProfileCard';
import { ProfileTable } from './components/ProfileTable';
import { ResultsToolbar } from './components/ResultsToolbar';
import './discovery.css';

interface DiscoveryWorkspaceProps {
  query: string;
  setQuery: (q: string) => void;
  submitQuery: (q: string) => void;
  debouncedQuery: string;
  engine: Engine;
  theme: string;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  filters: SearchParams & { page: number; limit: number; sortBy: NonNullable<SearchParams['sortBy']> };
  updateFilters: (patch: Partial<SearchParams>, replace?: boolean) => void;
  clearAllFilters: () => void;
  onSkill: (skill: string) => void;
  required: string[];
  shareURL: string;
  response: SearchResponse | null;
  facets?: FacetsResponse['facets'];
  profiles: ProfileSummary[];
  isLoading: boolean;
  error: string | null;
  demo: boolean;
  databaseOnly: boolean;
  selection: Selection;
  discover: Discover;
  onSelectProfile: (p: ProfileSummary) => void;
  onOpenImport?: () => void;
  handlePageChange: (page: number) => void;
  handleLimitChange: (limit: number) => void;
  handleSortChange: (sortBy: SearchParams['sortBy']) => void;
  refetch: () => void;
}

export function DiscoveryWorkspace({
  query,
  setQuery,
  submitQuery,
  debouncedQuery,
  engine,
  theme,
  viewMode,
  setViewMode,
  filters,
  updateFilters,
  clearAllFilters,
  onSkill,
  required,
  shareURL,
  response,
  facets,
  profiles,
  isLoading,
  error,
  demo,
  databaseOnly,
  selection,
  discover,
  onSelectProfile,
  onOpenImport,
  handlePageChange,
  handleLimitChange,
  handleSortChange,
  refetch,
}: DiscoveryWorkspaceProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [activeId, setActiveId] = useState<string | undefined>();
  const splitRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!profiles.length) {
      setActiveId(undefined);
      return;
    }
    setActiveId((prev) => (prev && profiles.some((p) => p.id === prev) ? prev : profiles[0].id));
  }, [profiles]);

  const count = filterCount(filters);
  const showStudio = viewMode === 'list' && profiles.length > 0;
  const activeIndex = Math.max(
    0,
    profiles.findIndex((p) => p.id === activeId),
  );
  const activeProfile = showStudio ? (profiles[activeIndex] ?? null) : null;

  const ribbonFilters = (
    <FacetedSidebar
      facets={facets}
      filters={filters}
      onFilterChange={updateFilters}
      onSkill={onSkill}
      onClearAll={clearAllFilters}
      layout="ribbon"
    />
  );

  const sheetFilters = (
    <FacetedSidebar
      facets={facets}
      filters={filters}
      onFilterChange={updateFilters}
      onSkill={onSkill}
      onClearAll={clearAllFilters}
      onClose={() => setShowFilters(false)}
      layout="sheet"
    />
  );

  return (
    <main id="discovery" className="discovery-main">
      {theme === 'light' && (
        <div className="prism-backdrop-layer" aria-hidden="true">
          <FlutedGlassCanvas variant="prism-sculpture" />
          <div className="prism-art__caustic" />
        </div>
      )}

      {!count && !debouncedQuery && filters.page === 1 && !error && (demo || !response) ? (
        <DiscoveryStage discover={discover} response={isLoading ? null : response} theme={theme} />
      ) : (
        <h1 className="sr-only">Talent Explorer</h1>
      )}

      <div className="wrap layout">
        <div className="workspace">
          <div className="search-row">
            <OmniSearchBar
              query={query}
              onQueryChange={setQuery}
              onSubmit={submitQuery}
              isLoading={isLoading}
              engine={engine}
            />
            <button
              type="button"
              className="btn-secondary mobile-filters"
              aria-label="Filters"
              aria-haspopup="dialog"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(true)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filters</span>
              {count > 0 && <b>{count}</b>}
            </button>
          </div>

          <div id="filters">{!showFilters && ribbonFilters}</div>

          {showFilters && (
            <Dialog label="Filter candidates" onClose={() => setShowFilters(false)}>
              <div className="sheet">
                {sheetFilters}
                <footer>
                  <span aria-live="polite">
                    {isLoading
                      ? 'Updating…'
                      : error
                        ? 'Results unavailable'
                        : (response?.pagination.totalItems ?? 0) + ' matches'}
                  </span>
                  <button type="button" className="btn-primary" onClick={() => setShowFilters(false)}>
                    Show results
                  </button>
                </footer>
              </div>
            </Dialog>
          )}

          <div id="results" tabIndex={-1}>
            <ResultsToolbar
              shareURL={shareURL}
              response={response}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortBy={filters.sortBy || 'relevance'}
              onSortChange={handleSortChange}
              databaseOnly={databaseOnly}
              isLoading={isLoading}
            />
            <ActiveFilters
              filters={filters}
              onClearAll={clearAllFilters}
              onRemoveFilter={(key, value) => {
                if (key === 'skills') {
                  updateFilters({ skills: filters.skills?.filter((s) => s !== value), page: 1 });
                } else if (key === 'salaryMin') {
                  updateFilters({ salaryMin: undefined, salaryMax: undefined, page: 1 });
                } else if (key === 'minExperience') {
                  updateFilters({ minExperience: undefined, maxExperience: undefined, page: 1 });
                } else {
                  updateFilters({ [key]: undefined, page: 1 });
                }
              }}
            />
            {isLoading && !response && <Skeleton viewMode={viewMode} count={6} />}
            {!isLoading && error && <ErrorState message={error} onRetry={refetch} />}
            {!isLoading && !error && !profiles.length && (
              <EmptyState
                suggest={(q) => discover({ q })}
                onResetFilters={() => {
                  discover();
                }}
                searchQuery={debouncedQuery}
                onOpenImport={onOpenImport}
              />
            )}
            {response && profiles.length > 0 && (
              <div
                aria-busy={isLoading}
                className={isLoading ? 'results-container is-refetching' : 'results-container'}
              >
                {viewMode !== 'table' ? (
                  <div ref={splitRef} className="workbench-split" data-studio={showStudio ? 'true' : 'false'}>
                    <CadSelectionLeader
                      containerRef={splitRef}
                      studioRef={studioRef}
                      activeId={activeProfile?.id}
                      enabled={showStudio}
                    />
                    <div className={'cards directory-' + viewMode}>
                      {profiles.map((profile) => (
                        <ProfileCard
                          key={profile.id}
                          profile={profile}
                          searchQuery={debouncedQuery}
                          required={required}
                          onSkill={onSkill}
                          onSelect={onSelectProfile}
                          selection={selection}
                          cadActive={showStudio && activeProfile?.id === profile.id}
                          onFocusSpecimen={showStudio ? (p) => setActiveId(p.id) : undefined}
                        />
                      ))}
                    </div>
                    {showStudio && (
                      <LiveOpticsStudio
                        profile={activeProfile}
                        engine={engine}
                        required={required}
                        onInspect={onSelectProfile}
                        studioRef={studioRef}
                      />
                    )}
                  </div>
                ) : (
                  <ProfileTable
                    profiles={profiles}
                    required={required}
                    onSkill={onSkill}
                    searchQuery={debouncedQuery}
                    onSelect={onSelectProfile}
                    selection={selection}
                  />
                )}
                <Pagination
                  onLimitChange={handleLimitChange}
                  pagination={response.pagination}
                  onPageChange={handlePageChange}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
