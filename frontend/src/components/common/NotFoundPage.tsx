import { ArrowLeft, Search, Compass } from 'lucide-react';
import { attemptedPath } from '../../routes';
import { CompassArt, Presets, type Discover } from '../layout/Discovery';
export function NotFoundPage({ path, discover }: { path: string; discover: Discover }) {
  return (
    <main className="wrap lost" id="results" tabIndex={-1}>
      <div className="lost-art">
        <CompassArt />
      </div>
      <div className="lost-copy">
        <h1>
          <span>404</span>Page not found
        </h1>
        <p>
          We couldn’t find <bdi>{attemptedPath(path)}</bdi>. Start a new search or pick a shortcut below.
        </p>
        <div className="row lost-actions">
          <button type="button" className="btn-primary" onClick={() => discover()}>
            <Compass size={17} />
            Back to Talent Explorer
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => (history.length > 1 ? history.back() : discover())}
          >
            <ArrowLeft size={16} />
            Go Back
          </button>
        </div>
        <search>
          <form
            className="row search-field"
            onSubmit={(e) => {
              e.preventDefault();
              discover({ q: String(new FormData(e.currentTarget).get('quick') || '').trim() });
            }}
          >
            <Search size={20} />
            <input
              name="quick"
              aria-label="Quick search"
              placeholder="Find talent…"
              maxLength={250}
              required
            />
            <button type="submit" className="btn-primary">
              Search
            </button>
          </form>
        </search>
        <Presets discover={discover} />
      </div>
    </main>
  );
}
