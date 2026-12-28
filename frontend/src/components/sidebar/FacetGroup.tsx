import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FacetBucket } from '../../types';
import { skillLabel } from '../../utils/formatters';

interface FacetGroupProps {
  title: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  defaultOpen?: boolean;
  initialLimit?: number;
  isMulti?: boolean;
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
}: FacetGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(false);
  const visible = buckets.filter(({ key }) => key.toLowerCase().includes(filter.trim().toLowerCase()));
  const rows = expanded || filter ? visible : visible.slice(0, initialLimit);
  return (
    <section className="facet">
      <button className="row facet-title" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        {title}
        {selectedValues.length > 0 && ' (' + selectedValues.length + ')'}
        <ChevronDown size={16} />
      </button>
      {open && (
        <>
          {isMulti && <small>Matches all selected skills</small>}
          {searchable && (
            <input
              type="search"
              className="facet-search"
              aria-label={'Filter ' + title}
              placeholder={'Find ' + title.toLowerCase()}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
          {rows.map(({ key, count }) => {
            const selected = selectedValues.includes(key);
            const label = isMulti ? skillLabel(key) : key;
            return (
              <button
                key={key}
                type="button"
                title={count + ' matching candidates'}
                className="row option"
                aria-pressed={selected}
                onClick={() => onToggle(key)}
              >
                <span aria-hidden="true" className={isMulti ? 'box' : 'circle'}>
                  {selected ? '✓' : ''}
                </span>
                {label}
                <span aria-hidden="true">{count}</span>
              </button>
            );
          })}
          {!rows.length && <p>No matching options</p>}
          {!filter && visible.length > initialLimit && (
            <button type="button" className="btn-ghost" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : 'Show ' + (visible.length - initialLimit) + ' more'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
