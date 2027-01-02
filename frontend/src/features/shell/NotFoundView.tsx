import { ArrowLeft, Compass, Search } from 'lucide-react';
import { FlutedPrismArt } from '../../components/ui/FlutedPrismArt';
import { attemptedPath } from '../../lib/validations/search.validation';
import { Presets } from '../discovery/components/DiscoveryStage';
import type { DiscoverFn } from './AppFooter';

export function NotFoundView({ path, discover }: { path: string; discover: DiscoverFn }) {
  return (
    <main className="wrap lost" id="results" tabIndex={-1}>
      <div className="lost-art">
        <FlutedPrismArt variant="lost" />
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
            <Compass size={16} aria-hidden="true" />
            Back to Talent Explorer
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => (history.length > 1 ? history.back() : discover())}
          >
            <ArrowLeft size={16} aria-hidden="true" />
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
            <Search size={19} aria-hidden="true" />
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
