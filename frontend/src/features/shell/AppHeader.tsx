import type { MouseEvent } from 'react';
import { Bookmark, ChevronDown, Compass, Database, Upload, X } from 'lucide-react';
import { Dialog } from '../../components/ui/Dialog';
import { FlutedGlassCanvas } from '../../components/ui/FlutedGlassCanvas';
import { Select } from '../../components/ui/Select';
import type { Engine } from '../../lib/models';

interface AppHeaderProps {
  about: boolean;
  setAbout: (value: boolean) => void;
  home: () => void;
  active: boolean;
  theme: string;
  onToggleTheme: () => void;
  searchEngine: Engine;
  onSearchEngineChange: (engine: Engine) => void;
  isElasticHealthy: boolean;
  demo: boolean;
  databaseOnly: boolean;
  onOpenImport?: () => void;
  count: number;
  onReview: () => void;
}

export function AppHeader({
  about,
  setAbout,
  home,
  active,
  theme,
  onToggleTheme,
  searchEngine,
  onSearchEngineChange,
  isElasticHealthy,
  demo,
  databaseOnly,
  onOpenImport,
  count,
  onReview,
}: AppHeaderProps) {
  function goHome(e: MouseEvent<HTMLAnchorElement>) {
    if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      home();
    }
  }
  return (
    <header className="top">
      {theme === 'dark' && (
        <div className="top__glass" aria-hidden="true">
          <FlutedGlassCanvas variant="header-ribbon" />
        </div>
      )}
      <div className="wrap masthead">
        <a className="brand" href="/" onClick={goHome}>
          Talent Explorer
        </a>
        <nav aria-label="Workspace">
          <a href="/" onClick={goHome} aria-current={active ? 'page' : undefined}>
            <Compass size={15} aria-hidden="true" />
            Discover
          </a>
          <button type="button" onClick={onReview}>
            <Bookmark size={15} aria-hidden="true" />
            Shortlist{' '}
            <span key={count} className="saved-count">
              {count}
            </span>
          </button>
        </nav>
        <div className="tools">
          {demo && (
            <button className="dataset" type="button" onClick={() => setAbout(true)}>
              <Database size={14} aria-hidden="true" />
              Synthetic profiles
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          )}
          {!databaseOnly && (isElasticHealthy || searchEngine === 'elasticsearch') && (
            <Select
              containerClassName="engine-select"
              aria-label="Search engine"
              value={searchEngine}
              onChange={(e) => onSearchEngineChange(e.target.value as Engine)}
            >
              <option value="database">SQLite FTS5</option>
              <option value="elasticsearch">Elasticsearch</option>
            </Select>
          )}
          {onOpenImport && (
            <button type="button" className="import-trigger" onClick={onOpenImport}>
              <Upload size={14} aria-hidden="true" /> Import
            </button>
          )}
          <button
            type="button"
            className="mode-toggle"
            aria-label={theme === 'light' ? 'Use dark mode' : 'Use light mode'}
            onClick={onToggleTheme}
          >
            <span className={theme === 'light' ? 'is-active' : undefined} aria-hidden="true">
              Day
            </span>
            <span className="mode-sep" aria-hidden="true">
              /
            </span>
            <span className={theme === 'dark' ? 'is-active' : undefined} aria-hidden="true">
              Night
            </span>
          </button>
        </div>
      </div>
      {about && (
        <Dialog label="About this dataset" onClose={() => setAbout(false)}>
          <section className="dataset-info">
            <div className="row">
              <h2>About this dataset</h2>
              <button
                className="btn-ghost"
                type="button"
                onClick={() => setAbout(false)}
                aria-label="Close dataset details"
              >
                <X size={20} />
              </button>
            </div>
            <p>
              This independent demo searches 300 fictional profiles. Names, illustrations, companies,
              locations and pay ranges are synthetic.
            </p>
            <p>
              The dataset is read-only. Your shortlist lasts until you refresh or close the tab. Recent
              searches stay in this tab and can be cleared from the search box.
            </p>
            <p>
              Search runs on SQLite FTS5. Best match uses full-text relevance for keyword searches. Times
              measure the query on the server.
            </p>
          </section>
        </Dialog>
      )}
    </header>
  );
}
