import { useEffect, useState } from 'react';
import { ArrowUp, Keyboard } from 'lucide-react';
import type { SearchParams } from '../../lib/models';

export type DiscoverFn = (filters?: SearchParams) => void;

interface AppFooterProps {
  demo: boolean;
  online: boolean | null;
  discover: DiscoverFn;
  onReview: () => void;
  about: () => void;
  shortcuts: () => void;
}

const repo = 'https://github.com/Pooria82/linkedin-talent-discovery';

export function AppFooter({ demo, online, discover, onReview, about, shortcuts }: AppFooterProps) {
  return (
    <footer className="site-end">
      <div className="wrap end-content">
        <div>
          <strong>
            <img src="/favicon.svg" width="22" height="22" alt="" />
            Talent Explorer
          </strong>
          <p>Discover and compare talent by skill, role and experience.</p>
          <p>
            {demo ? 'Independent synthetic demo' : 'Independent workspace'} (no affiliation with LinkedIn).
          </p>
        </div>
        <nav aria-label="Quick links">
          <button type="button" onClick={() => discover()}>
            Discover
          </button>
          <button type="button" onClick={onReview}>
            Shortlist
          </button>
          {demo && (
            <button type="button" onClick={about}>
              About dataset
            </button>
          )}
          <button type="button" onClick={shortcuts}>
            <Keyboard size={15} aria-hidden="true" />
            Keyboard shortcuts
          </button>
        </nav>
        <div className="end-meta">
          <span className="api-state" data-online={online === null ? 'null' : String(online)}>
            <i className="signal" />
            {online === null ? 'Checking API' : online ? 'API online' : 'API unavailable'}
          </span>
          <div className="row">
            <a href={repo} rel="noreferrer">
              GitHub
            </a>
            <a href={repo + '/blob/main/LICENSE'} rel="noreferrer">
              MIT License
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    function update() {
      setVisible(window.scrollY > 450);
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  if (!visible) return null;
  return (
    <button
      type="button"
      className="back-top btn-primary"
      aria-label="Back to top"
      onClick={() => {
        document.querySelector<HTMLElement>('.brand')?.focus({ preventScroll: true });
        window.scrollTo({
          top: 0,
          behavior: matchMedia('(prefers-reduced-motion:no-preference)').matches ? 'smooth' : 'instant',
        });
      }}
    >
      <ArrowUp size={18} />
    </button>
  );
}
