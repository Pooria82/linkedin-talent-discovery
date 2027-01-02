import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { skillLabel } from '../../../lib/helpers/formatters';
import type { FacetBucket } from '../../../lib/models';

interface FacetGroupProps {
  title: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  defaultOpen?: boolean;
  initialLimit?: number;
  isMulti?: boolean;
  inline?: boolean;
}

export function FacetGroup({
  title,
  buckets,
  selectedValues,
  onToggle,
  searchable,
  defaultOpen = false,
  initialLimit = 5,
  isMulti,
  inline = false,
}: FacetGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(false);
  const wrapRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!inline || !open || isMulti) return;
    function dismiss(e: Event) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', onKey);
    };
  }, [inline, open, isMulti]);

  const selected = selectedValues.map((key) => buckets.find((b) => b.key === key) ?? { key, count: 0 });
  const choices = [...selected, ...buckets.filter((b) => !selectedValues.includes(b.key))];
  const visible = choices.filter(({ key }) => key.toLowerCase().includes(filter.trim().toLowerCase()));
  const limit = Math.max(initialLimit, selected.length);
  const rows = expanded || filter ? visible : visible.slice(0, limit);

  // Desktop inline skills strip: keep top skills directly clickable without a popover
  if (inline && isMulti) {
    return (
      <section ref={wrapRef} className="facet-ribbon__skills" aria-label={title}>
        {searchable && (
          <div className="find find--compact">
            <Search size={13} aria-hidden="true" />
            <input
              type="search"
              autoComplete="off"
              name={title}
              className="facet-search"
              aria-label={'Filter ' + title}
              placeholder="Filter skills…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
        )}
        <div className="facet-ribbon__pills">
          {rows.map(({ key, count }) => {
            const isSelected = selectedValues.includes(key);
            return (
              <button
                key={key}
                type="button"
                title={count + ' matching candidates'}
                className="ribbon-skill"
                aria-pressed={isSelected}
                onClick={() => onToggle(key)}
              >
                <span>{skillLabel(key)}</span>
                <span className="mono ribbon-skill__n" aria-hidden="true">
                  {count}
                </span>
              </button>
            );
          })}
          {!rows.length && <span className="ribbon-empty">No matching skills</span>}
          {!filter && visible.length > limit && (
            <button type="button" className="ribbon-more" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : `+${visible.length - limit} more`}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={wrapRef}
      className={inline ? 'facet facet--popover' : 'facet'}
      data-open={open ? 'true' : 'false'}
    >
      <button className="row facet-title" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        {title}
        {selectedValues.length > 0 && ' (' + selectedValues.length + ')'}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className={inline ? 'facet-popover' : 'fold'} aria-hidden={!open}>
        <div>
          {isMulti && <small>Match all selected skills</small>}
          {searchable && (
            <div className="find">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                autoComplete="off"
                name={title}
                className="facet-search"
                aria-label={'Filter ' + title}
                placeholder={'Find ' + title.toLowerCase() + '…'}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          )}
          <div className="facet-options">
            {rows.map(({ key, count }) => {
              const isSelected = selectedValues.includes(key);
              const label = isMulti ? skillLabel(key) : key;
              return (
                <button
                  key={key}
                  type="button"
                  title={count + ' matching candidates'}
                  className="row option"
                  aria-pressed={isSelected}
                  onClick={() => onToggle(key)}
                >
                  <span aria-hidden="true" className={isMulti ? 'box' : 'circle'}>
                    {isSelected ? '✓' : ''}
                  </span>
                  <span className="option__label">{label}</span>
                  <span aria-hidden="true" className="option__count">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          {!rows.length && <p>No matching options</p>}
          {!filter && visible.length > limit && (
            <button type="button" className="btn-ghost more" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : 'Show ' + (visible.length - limit) + ' more'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
