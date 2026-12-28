import { Discovery } from './components/layout/Discovery';
import { useToast } from './components/common/Toast';
import { BackToTop } from './components/layout/Footer';
import { Footer } from './components/layout/Footer';
import { NotFoundPage } from './components/common/NotFoundPage';
import { Shortcuts } from './components/common/Shortcuts';
import React, { useEffect, useCallback, useMemo, useState } from 'react';
import { useTheme } from './hooks/useTheme';
import { useSearch } from './hooks/useSearch';
import { Navbar } from './components/layout/Navbar';
import { OmniSearchBar } from './components/search/OmniSearchBar';
import { Dialog } from './components/common/Dialog';
import { FacetedSidebar, filterCount } from './components/sidebar/FacetedSidebar';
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
    submitQuery,
    debouncedQuery,
    engine,
    setEngine,
    viewMode,
    setViewMode,
    filters,
    updateFilters,
    clearAllFilters: resetFilters,
    shareURL,
    response,
    facets,
    isLoading,
    error,
    capabilities,
    isElasticHealthy,
    selectedProfile,
    review,
    id,
    discover,
    openShortlist,
    closeLayer,
    missing,
    path,
    apiOnline,
    selectProfile,

    handlePageChange,
    handleLimitChange,
    handleSortChange,
    refetch,
  } = useSearch();

  const profiles = response?.data || [];

  const [saved, setSaved] = useState<ProfileSummary[]>([]);
  const [about, setAbout] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  useEffect(() => {
    if (id) return;
    const name = missing ? 'Page Not Found (404)' : review ? 'Shortlist' : debouncedQuery.trim();
    document.title = name
      ? name + ' \u00b7 Talent Explorer'
      : 'Talent Explorer \u00b7 Instant Candidate Discovery';
    if (!missing) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.append(meta);
    return () => meta.remove();
  }, [id, review, missing, debouncedQuery]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.closest('input,textarea,select')))
      )
        return;
      if (e.key === '?') setShortcuts(true);
      else if (e.key.toLowerCase() === 't') toggleTheme();
      else if (e.key === '/' && missing) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('[name=quick]')?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [toggleTheme, missing]);
  const [showFilters, setShowFilters] = useState(false);
  const notify = useToast();
  const clearAllFilters = () => {
    resetFilters();
    notify({ message: 'Filters cleared', group: 'filters' });
  };
  const selection = useMemo(
    () => ({
      saved,
      toggle: (p: ProfileSummary) => {
        const index = saved.findIndex((item) => item.id === p.id);
        const group = 'save-' + p.id;
        if (index === -1) {
          // A direct link loads a full detail payload. Retain only comparison fields.
          const {
            id,
            fullName,
            primaryJobTitle,
            primaryCompanyName,
            primaryCompanyIndustry,
            location,
            inferredYearsExperience,
            inferredSalaryRange,
            skills,
          } = p;
          setSaved([
            ...saved,
            {
              id,
              fullName,
              primaryJobTitle,
              primaryCompanyName,
              primaryCompanyIndustry,
              location,
              inferredYearsExperience,
              inferredSalaryRange,
              skills,
            },
          ]);
          notify({
            group,
            message: 'Candidate saved',
            action: { name: 'View Shortlist', run: review ? closeLayer : openShortlist },
          });
        } else {
          const removed = saved[index];
          setSaved(saved.filter((item) => item.id !== p.id));
          notify({
            group,
            message: 'Candidate removed',
            action: {
              name: 'Undo',
              run: () =>
                setSaved((prev) =>
                  prev.some((item) => item.id === p.id)
                    ? prev
                    : [...prev.slice(0, index), removed, ...prev.slice(index)],
                ),
            },
          });
        }
      },
    }),
    [saved, notify, openShortlist, review, closeLayer],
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
  const count = filterCount(filters);
  const sidebar = (
    <FacetedSidebar
      facets={facets}
      filters={filters}
      onFilterChange={updateFilters}
      onSkill={onSkill}
      onClearAll={clearAllFilters}
      onClose={showFilters ? () => setShowFilters(false) : undefined}
    />
  );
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
        onReview={openShortlist}
        about={about}
        setAbout={setAbout}
        home={() => discover()}
        active={!missing && !id && !review}
      />
      {missing ? (
        <NotFoundPage path={path} discover={discover} />
      ) : (
        <main id="discovery">
          {!count && !debouncedQuery && filters.page === 1 && !error && (demo || !response) ? (
            <Discovery discover={discover} response={isLoading ? null : response} />
          ) : (
            <h1 className="sr-only">Talent Explorer</h1>
          )}
          <div className="wrap layout">
            <div id="filters">{!showFilters && sidebar}</div>
            {showFilters && (
              <Dialog label="Filter candidates" onClose={() => setShowFilters(false)}>
                <div className="sheet">
                  {sidebar}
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
                  <SlidersHorizontal size={17} />
                  <span>Filters</span>
                  {count > 0 && <b>{count}</b>}
                </button>
              </div>
              <div id="results" tabIndex={-1}>
                <StatsBar
                  shareURL={shareURL}
                  response={response}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  sortBy={filters.sortBy || 'relevance'}
                  onSortChange={handleSortChange}
                  databaseOnly={demo || capabilities.disabled}
                  isLoading={isLoading}
                />
                <ActiveFilters
                  filters={filters}
                  onClearAll={clearAllFilters}
                  onRemoveFilter={(key, value) => {
                    if (key === 'skills')
                      updateFilters({ skills: filters.skills?.filter((s) => s !== value), page: 1 });
                    else if (key === 'salaryMin')
                      updateFilters({ salaryMin: undefined, salaryMax: undefined, page: 1 });
                    else if (key === 'minExperience')
                      updateFilters({ minExperience: undefined, maxExperience: undefined, page: 1 });
                    else updateFilters({ [key]: undefined, page: 1 });
                  }}
                />
                {isLoading && !response && <SkeletonLoader viewMode={viewMode} count={6} />}
                {!isLoading && error && <ErrorState message={error} onRetry={refetch} />}
                {!isLoading && !error && !profiles.length && (
                  <EmptyState
                    suggest={(q) => discover({ q })}
                    onResetFilters={() => {
                      discover();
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
      )}
      <BackToTop />
      <Footer
        discover={discover}
        onReview={openShortlist}
        about={() => setAbout(true)}
        shortcuts={() => setShortcuts(true)}
        online={apiOnline}
        demo={demo}
      />
      {shortcuts && <Shortcuts close={() => setShortcuts(false)} />}
      {review && <Shortlist selection={selection} onClose={closeLayer} onSelect={selectProfile} />}
      {id && (
        <ProfileDrawer
          profiles={review ? saved : profiles}
          onSelect={selectProfile}
          fromShortlist={review}
          demo={demo}
          allowContacts={capabilities.allowContacts}
          id={id}
          summary={selectedProfile}
          engine={engine}
          selection={selection}
          onClose={closeLayer}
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
