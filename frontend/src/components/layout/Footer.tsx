import { useState, useEffect } from 'react';
import { ArrowUp, Keyboard, ArrowUpRight } from 'lucide-react';
import type { Discover } from './Discovery';
interface Props {
  demo: boolean;
  online: boolean | null;
  discover: Discover;
  onReview: () => void;
  about: () => void;
  shortcuts: () => void;
}
const repo = 'https://github.com/Pooria82/linkedin-talent-discovery';
export function Footer({ demo, online, discover, onReview, about, shortcuts }: Props) {
  return (
    <footer className="site-end">
      <div className="wrap end-content">
        <div>
          <strong>
            <img src="/favicon.svg" width="25" height="25" alt="" />
            Talent Explorer
          </strong>
          <p>Discover and compare talent by skill, role and experience.</p>
          <p>
            {demo ? 'Independent synthetic demo' : 'Independent workspace'} · No affiliation with LinkedIn.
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
            <Keyboard size={16} />
            Keyboard shortcuts
          </button>
        </nav>
        <div>
          <span className="api-state" data-online={online}>
            <i className="signal" />
            {online === null ? 'Checking API' : online ? 'API online' : 'API unavailable'}
          </span>
          <div className="row">
            <a href={repo} rel="noreferrer">
              GitHub <ArrowUpRight size={14} />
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
      <ArrowUp size={19} />
    </button>
  );
}
