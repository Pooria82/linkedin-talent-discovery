import { Bookmark, Database, FileUp, Layers, Moon, Sun } from 'lucide-react';
import type { Engine } from '../../api/client';

interface Props {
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
  return (
    <header className="top">
      <div className="wrap row">
        <div className="brand row">
          <Layers size={38} aria-hidden="true" />
          <div>
            <h1>Talent Explorer</h1>
            <p>{demo ? 'Independent demo · Synthetic profiles' : 'Independent talent search'}</p>
          </div>
        </div>
        <div className="row tools">
          {databaseOnly ? (
            <span className="engine row">
              <Database size={15} /> SQLite FTS5
            </span>
          ) : isElasticHealthy || searchEngine === 'elasticsearch' ? (
            <select
              aria-label="Search engine"
              value={searchEngine}
              onChange={(e) => onSearchEngineChange(e.target.value as Engine)}
            >
              <option value="database">SQLite FTS5</option>
              <option value="elasticsearch">Elasticsearch</option>
            </select>
          ) : null}
          {onOpenImport && (
            <button type="button" className="btn-secondary" onClick={onOpenImport}>
              <FileUp size={16} /> Import
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onReview}>
            <Bookmark size={16} /> Shortlist ({count})
          </button>
          <button
            type="button"
            aria-label={theme === 'light' ? 'Use dark mode' : 'Use light mode'}
            onClick={onToggleTheme}
            className="btn-ghost"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
