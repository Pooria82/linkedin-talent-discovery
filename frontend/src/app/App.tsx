import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '../components/ui/Toast';
import { DiscoveryWorkspace } from '../features/discovery/DiscoveryWorkspace';
import { ProfileDrawer } from '../features/profile-inspector/ProfileDrawer';
import { AppFooter, BackToTop } from '../features/shell/AppFooter';
import { AppHeader } from '../features/shell/AppHeader';
import { NotFoundView } from '../features/shell/NotFoundView';
import { ShortcutsDialog } from '../features/shell/ShortcutsDialog';
import '../features/shell/shell.css';
import { ShortlistDock } from '../features/shortlist/components/ShortlistDock';
import { ShortlistModal } from '../features/shortlist/ShortlistModal';
import { useSearchQuery } from '../lib/queries/search.query';
import { useShortlistState } from '../lib/states/shortlist.state';
import { useThemeState } from '../lib/states/theme.state';

const DataImportModal = React.lazy(() =>
  import('../features/ingest/DataImportModal').then((m) => ({ default: m.DataImportModal })),
);

const noSkills: string[] = [];

export const App: React.FC = () => {
  const { theme, toggleTheme } = useThemeState();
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
  } = useSearchQuery();

  const profiles = response?.data || [];
  const [about, setAbout] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const notify = useToast();
  const selection = useShortlistState(notify, openShortlist, review, closeLayer);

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
      ) {
        return;
      }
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

  const clearAllFilters = () => {
    resetFilters();
    notify({ message: 'Filters cleared', group: 'filters' });
  };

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
      <AppHeader
        theme={theme}
        onToggleTheme={toggleTheme}
        searchEngine={engine}
        onSearchEngineChange={setEngine}
        isElasticHealthy={isElasticHealthy}
        demo={demo}
        databaseOnly={demo || capabilities.disabled}
        onOpenImport={openImport}
        count={selection.saved.length}
        onReview={openShortlist}
        about={about}
        setAbout={setAbout}
        home={() => discover()}
        active={!missing && !id && !review}
      />
      {missing ? (
        <NotFoundView path={path} discover={discover} />
      ) : (
        <DiscoveryWorkspace
          query={query}
          setQuery={setQuery}
          submitQuery={submitQuery}
          debouncedQuery={debouncedQuery}
          engine={engine}
          theme={theme}
          viewMode={viewMode}
          setViewMode={setViewMode}
          filters={filters}
          updateFilters={updateFilters}
          clearAllFilters={clearAllFilters}
          onSkill={onSkill}
          required={required}
          shareURL={shareURL}
          response={response}
          facets={facets}
          profiles={profiles}
          isLoading={isLoading}
          error={error}
          demo={demo}
          databaseOnly={demo || capabilities.disabled}
          selection={selection}
          discover={discover}
          onSelectProfile={selectProfile}
          onOpenImport={openImport}
          handlePageChange={handlePageChange}
          handleLimitChange={handleLimitChange}
          handleSortChange={handleSortChange}
          refetch={refetch}
        />
      )}
      <BackToTop />
      {!missing && !review && !id && (
        <ShortlistDock
          selection={selection}
          theme={theme}
          onSelectProfile={selectProfile}
          onCompare={openShortlist}
        />
      )}
      <AppFooter
        discover={discover}
        onReview={openShortlist}
        about={() => setAbout(true)}
        shortcuts={() => setShortcuts(true)}
        online={apiOnline}
        demo={demo}
      />
      {shortcuts && <ShortcutsDialog close={() => setShortcuts(false)} />}
      {review && <ShortlistModal selection={selection} onClose={closeLayer} onSelect={selectProfile} />}
      {id && (
        <ProfileDrawer
          profiles={review ? selection.saved : profiles}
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
