import type { MouseEvent } from 'react';
import { Bookmark, ChevronDown, Compass, Database, Moon, Sun, Upload, X } from 'lucide-react';
import { Dialog } from '../common/Dialog';
import type { Engine } from '../../api/client';

interface Props {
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
export function Navbar({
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
}: Props) {
  function goHome(e: MouseEvent<HTMLAnchorElement>) {
    if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      home();
    }
  }
  return (
    <header className="top">
      <div className="wrap masthead">
        <a className="brand" href="/" onClick={goHome}>
          <img src="/favicon.svg" width="34" height="34" alt="" />
          Talent Explorer
        </a>
        <nav aria-label="Workspace">
          <a href="/" onClick={goHome} aria-current={active ? 'page' : undefined}>
            <Compass size={17} />
            Discover
          </a>
          <button type="button" onClick={onReview}>
            <Bookmark size={17} />
            Shortlist{' '}
            <span key={count} className="saved-count">
              {count}
            </span>
          </button>
        </nav>
        <div className="tools">
          {demo && (
            <button className="dataset" type="button" onClick={() => setAbout(true)}>
              <Database size={15} />
              Synthetic profiles
              <ChevronDown size={14} />
            </button>
          )}
          {!databaseOnly && (isElasticHealthy || searchEngine === 'elasticsearch') && (
            <select
              aria-label="Search engine"
              value={searchEngine}
              onChange={(e) => onSearchEngineChange(e.target.value as Engine)}
            >
              <option value="database">SQLite FTS5</option>
              <option value="elasticsearch">Elasticsearch</option>
            </select>
          )}
          {onOpenImport && (
            <button type="button" onClick={onOpenImport}>
              <Upload size={16} /> Import
            </button>
          )}
          <button
            type="button"
            className="mode-toggle"
            aria-label={theme === 'light' ? 'Use dark mode' : 'Use light mode'}
            onClick={onToggleTheme}
          >
            <Moon size={18} aria-hidden="true" />
            <Sun size={18} aria-hidden="true" />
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
