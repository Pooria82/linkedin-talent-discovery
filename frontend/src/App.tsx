import React, { useState } from 'react';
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
import { DataImportModal } from './components/ingest/DataImportModal';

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

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Navbar */}
      <Navbar
        theme={theme}
        onToggleTheme={toggleTheme}
        searchEngine={engine}
        onSearchEngineChange={setEngine}
        isElasticHealthy={isElasticHealthy}
        onOpenImport={() => setIsImportModalOpen(true)}
      />

      {/* Main Container */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: '1440px',
          margin: '0 auto',
          padding: '1.5rem 2rem 3rem',
        }}
      >
        {/* Omni Search Section */}
        <section style={{ marginBottom: '1.75rem' }}>
          <OmniSearchBar
            query={query}
            onQueryChange={setQuery}
            isLoading={isLoading}
            onSearchSubmit={() => updateFilters({ page: 1 })}
          />
        </section>

        {/* Content Layout: Sidebar + Results */}
        <div
          style={{
            display: 'flex',
            gap: '1.75rem',
            alignItems: 'flex-start',
          }}
        >
          {/* Faceted Filter Sidebar */}
          <FacetedSidebar
            facets={facets}
            filters={filters}
            onFilterChange={updateFilters}
            onClearAll={clearAllFilters}
          />

          {/* Results Area */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Stats Bar (Sort, View Mode, Latency, Export, Import) */}
            <StatsBar
              response={response}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortBy={filters.sortBy || 'relevance'}
              onSortChange={handleSortChange}
              limit={filters.limit || 20}
              onLimitChange={handleLimitChange}
              isLoading={isLoading}
              onOpenImport={() => setIsImportModalOpen(true)}
            />

            {/* Initial Loading Skeleton */}
            {isLoading && !response && (
              <SkeletonLoader viewMode={viewMode} count={viewMode === 'grid' ? 6 : 8} />
            )}

            {/* Error State */}
            {!isLoading && error && (
              <ErrorState message={error} onRetry={refetch} />
            )}

            {/* Empty State */}
            {!isLoading && !error && profiles.length === 0 && (
              <EmptyState
                onResetFilters={clearAllFilters}
                onSuggestionClick={(suggestion) => {
                  setQuery(suggestion);
                  updateFilters({ page: 1 });
                }}
                searchQuery={debouncedQuery}
                onOpenImport={() => setIsImportModalOpen(true)}
              />
            )}

            {/* Results Display with Smooth Refetching Transition */}
            {profiles.length > 0 && (
              <div className={`results-container ${isLoading ? 'is-refetching' : ''}`}>
                {viewMode === 'grid' ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                      gap: '1.25rem',
                      marginBottom: '1.5rem',
                    }}
                  >
                    {profiles.map((profile) => (
                      <ProfileCard
                        key={profile.id}
                        profile={profile}
                        searchQuery={debouncedQuery}
                        onSelect={selectProfile}
                      />
                    ))}
                  </div>
                ) : (
                  <ProfileTable
                    profiles={profiles}
                    searchQuery={debouncedQuery}
                    onSelect={selectProfile}
                  />
                )}

                {/* Pagination Controls */}
                {response && response.pagination.totalItems > 0 && (
                  <Pagination
                    pagination={response.pagination}
                    onPageChange={handlePageChange}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Slide-over Full Profile Drawer */}
      <ProfileDrawer
        profile={selectedProfile}
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
      />

      {/* Dataset Import Modal (JSON, CSV, TXT) */}
      <DataImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => {
          refetch();
        }}
      />
    </div>
  );
};

export default App;
