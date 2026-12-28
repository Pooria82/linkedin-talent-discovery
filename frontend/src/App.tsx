import React, { useCallback, useMemo, useState } from 'react';
import { useTheme } from './hooks/useTheme';
import { useSearch } from './hooks/useSearch';
import { Navbar } from './components/layout/Navbar';
import { OmniSearchBar } from './components/search/OmniSearchBar';
import { FacetedSidebar } from './components/sidebar/FacetedSidebar';
import { StatsBar } from './components/layout/StatsBar';
import { ProfileCard } from './components/results/ProfileCard';
import { ProfileTable } from './components/results/ProfileTable';
import { ProfileDrawer } from './components/results/ProfileDrawer';
import { Pagination } from './components/results/Pagination';
import { SkeletonLoader } from './components/common/SkeletonLoader';
import { EmptyState } from './components/common/EmptyState';
import { ErrorState } from './components/common/ErrorState';
import { Shortlist } from './components/results/Shortlist';
import { ActiveFilters } from './components/sidebar/ActiveFilters';
import type { ProfileSummary } from './types';
import { SlidersHorizontal } from 'lucide-react';
const DataImportModal = React.lazy(() =>
  import('./components/ingest/DataImportModal').then((m) => ({ default: m.DataImportModal })),
);

const noSkills: string[] = [];

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const {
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
  } = useSearch();

  const profiles = response?.data || [];

  const [saved, setSaved] = useState<ProfileSummary[]>([]);
  const [review, setReview] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const selection = useMemo(
    () => ({
      saved,
      toggle: (p: ProfileSummary) =>
        setSaved((prev) =>
          prev.some((item) => item.id === p.id) ? prev.filter((item) => item.id !== p.id) : [...prev, p],
        ),
    }),
    [saved],
  );
  const required = filters.skills ?? noSkills;
  const onSkill = useCallback(
    (skill: string) => {
      updateFilters({
        skills: required.includes(skill) ? required.filter((item) => item !== skill) : [...required, skill],
        page: 1,
      });
    },
    [required, updateFilters],
  );
  const demo = capabilities.demo || response?.meta.synthetic === true;
  const openImport = !demo && capabilities.ingest ? () => setIsImportModalOpen(true) : undefined;
  return (
    <>
      <a className="skip" href="#results">
        Skip to results
      </a>
      <Navbar
        theme={theme}
        onToggleTheme={toggleTheme}
        searchEngine={engine}
        onSearchEngineChange={setEngine}
        isElasticHealthy={isElasticHealthy}
        demo={demo}
        databaseOnly={demo || capabilities.disabled}
        onOpenImport={openImport}
        count={saved.length}
        onReview={() => setReview(true)}
      />
      <main className="wrap">
        <OmniSearchBar query={query} onQueryChange={setQuery} isLoading={isLoading} engine={engine} />
        <button
          type="button"
          className="btn-secondary mobile-filters"
          aria-expanded={showFilters}
          aria-controls="filters"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={16} /> {showFilters ? 'Show results' : 'Filters'}
        </button>
        <div className="layout">
          <div id="filters" className={showFilters ? 'open' : ''}>
            <FacetedSidebar
              facets={facets}
              filters={filters}
              onFilterChange={updateFilters}
              onClearAll={clearAllFilters}
            />
            <button
              type="button"
              className="btn-primary mobile-filters"
              onClick={() => {
                setShowFilters(false);
                document.getElementById('results')?.focus();
              }}
            >
              Show results
            </button>
          </div>
          <div id="results" tabIndex={-1}>
            <StatsBar
              response={response}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortBy={filters.sortBy || 'relevance'}
              onSortChange={handleSortChange}
              limit={filters.limit || 20}
              onLimitChange={handleLimitChange}
              isLoading={isLoading}
            />
            <ActiveFilters
              filters={filters}
              onClearAll={clearAllFilters}
              onRemoveFilter={(key, value) => {
                if (key === 'skills')
                  updateFilters({ skills: filters.skills?.filter((s) => s !== value), page: 1 });
                else if (key === 'minExperience')
                  updateFilters({ minExperience: undefined, maxExperience: undefined, page: 1 });
                else updateFilters({ [key]: undefined, page: 1 });
              }}
            />
            {isLoading && !response && <SkeletonLoader viewMode={viewMode} count={6} />}
            {!isLoading && error && <ErrorState message={error} onRetry={refetch} />}
            {!isLoading && !error && !profiles.length && (
              <EmptyState
                onResetFilters={() => {
                  setQuery('');
                  clearAllFilters();
                }}
                searchQuery={debouncedQuery}
                onOpenImport={openImport}
              />
            )}
            {response && profiles.length > 0 && (
              <div
                aria-busy={isLoading}
                className={isLoading ? 'results-container is-refetching' : 'results-container'}
              >
                {viewMode !== 'table' ? (
                  <div className={'cards directory-' + viewMode}>
                    {profiles.map((profile) => (
                      <ProfileCard
                        key={profile.id}
                        profile={profile}
                        searchQuery={debouncedQuery}
                        required={required}
                        onSkill={onSkill}
                        onSelect={selectProfile}
                        selection={selection}
                      />
                    ))}
                  </div>
                ) : (
                  <ProfileTable
                    profiles={profiles}
                    required={required}
                    onSkill={onSkill}
                    searchQuery={debouncedQuery}
                    onSelect={selectProfile}
                    selection={selection}
                  />
                )}
                <Pagination pagination={response.pagination} onPageChange={handlePageChange} />
              </div>
            )}
          </div>
        </div>
      </main>
      {review && (
        <Shortlist selection={selection} onClose={() => setReview(false)} onSelect={selectProfile} />
      )}
      {isDrawerOpen && selectedProfile && (
        <ProfileDrawer
          key={selectedProfile.id}
          profile={selectedProfile}
          engine={engine}
          selection={selection}
          onClose={closeDrawer}
        />
      )}
      {isImportModalOpen && capabilities.ingest && (
        <React.Suspense fallback={<p role="status">Opening import…</p>}>
          <DataImportModal isOpen onClose={() => setIsImportModalOpen(false)} onSuccess={refetch} />
        </React.Suspense>
      )}
    </>
  );
};
export default App;
