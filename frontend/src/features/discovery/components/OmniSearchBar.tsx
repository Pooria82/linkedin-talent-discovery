import { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { Kbd } from '../../../components/ui/Kbd';
import { autocomplete } from '../../../lib/api/search.api';
import { useDebounce } from '../../../lib/hooks/useDebounce';
import { useSearchHistory } from '../../../lib/hooks/useSearchHistory';
import type { Engine, Suggestion } from '../../../lib/models';

interface OmniSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  onSubmit: (value: string) => void;
  isLoading: boolean;
  engine: Engine;
}

export function OmniSearchBar({ query, onQueryChange, onSubmit, isLoading, engine }: OmniSearchBarProps) {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 700px)').matches);
  useEffect(() => {
    const breakpoint = window.matchMedia('(max-width: 700px)');
    const update = () => setCompact(breakpoint.matches);
    breakpoint.addEventListener('change', update);
    return () => breakpoint.removeEventListener('change', update);
  }, []);

  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [matches, setMatches] = useState<Suggestion[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const { history, addTerm, clearHistory, removeTerm } = useSearchHistory();
  const term = query.trim();
  const prefix = useDebounce(term, 160);
  const recent = history.map((text) => ({ text, category: 'Recent' }));
  const items = term ? matches : recent;
  const show = open && items.length > 0;

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !document.querySelector('dialog[open]') &&
        !(
          e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.closest('input,textarea,select'))
        )
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    setMatches([]);
    setActive(-1);
    setUnavailable(false);
    if (!open || term !== prefix || prefix.length < 2 || prefix.length > 100) return;
    const controller = new AbortController();
    autocomplete(prefix, engine, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data)) setMatches(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true);
      });
    return () => controller.abort();
  }, [prefix, term, engine, open]);

  function submit(value: string) {
    onSubmit(value);
    if (value.trim()) addTerm(value);
    setOpen(false);
    setActive(-1);
  }

  return (
    <search
      className="omni"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="row search-field" aria-busy={isLoading}>
        {isLoading && <span className="progress" aria-hidden="true" />}
        <Search size={19} aria-hidden="true" />
        <input
          ref={input}
          name="query"
          enterKeyHint="search"
          aria-keyshortcuts="/"
          role="combobox"
          aria-label="Search candidates"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={show ? 'matches' : undefined}
          aria-activedescendant={show && active >= 0 ? 'match-' + active : undefined}
          value={query}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          maxLength={250}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          autoComplete="off"
          placeholder={compact ? 'Find talent…' : 'Search candidates, skills, roles or companies…'}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') {
              setOpen(false);
              setActive(-1);
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              submit((show && items[active]?.text) || query);
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              if (items.length) {
                const next =
                  active < 0
                    ? e.key === 'ArrowDown'
                      ? 0
                      : items.length - 1
                    : (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                setActive(next);
                document.getElementById('match-' + next)?.scrollIntoView({ block: 'nearest' });
              }
            }
          }}
        />
        {isLoading && <Loader2 className="spinner" size={17} aria-hidden="true" />}
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            className="btn-ghost"
            onClick={() => {
              onSubmit('');
              input.current?.focus();
            }}
          >
            <X size={17} />
          </button>
        ) : (
          <Kbd>/</Kbd>
        )}
        <button type="button" className="btn-primary run-search" onClick={() => submit(query)}>
          Search
        </button>
      </div>
      {open && (show || unavailable) && (
        <div className="suggestions">
          {unavailable && <p role="status">Suggestions unavailable. You can still search.</p>}
          {show && (
            <div id="matches" role="listbox" aria-label="Search suggestions">
              {items.map(({ text, category }, i) => (
                <button
                  type="button"
                  key={category + text}
                  tabIndex={-1}
                  id={'match-' + i}
                  role="option"
                  aria-selected={active === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => submit(text)}
                >
                  <Search size={14} aria-hidden="true" />
                  <span>{text}</span>
                  <small>{category}</small>
                </button>
              ))}
            </div>
          )}
          {!term && history.length > 0 && (
            <div className="row">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  clearHistory();
                  input.current?.focus();
                }}
              >
                Clear recent searches
              </button>
              {active >= 0 && items[active] && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    removeTerm(items[active].text);
                    setActive(-1);
                    input.current?.focus();
                  }}
                >
                  Remove selected
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </search>
  );
}
