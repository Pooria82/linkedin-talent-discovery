import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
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
  // Always allow removing selected options, even if a different filter rules them out.
  const selected = selectedValues.map((key) => buckets.find((b) => b.key === key) ?? { key, count: 0 });
  const choices = [...selected, ...buckets.filter((b) => !selectedValues.includes(b.key))];
  const visible = choices.filter(({ key }) => key.toLowerCase().includes(filter.trim().toLowerCase()));
  const limit = Math.max(initialLimit, selected.length);
  const rows = expanded || filter ? visible : visible.slice(0, limit);
  return (
    <section className="facet">
      <button className="row facet-title" type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        {title}
        {selectedValues.length > 0 && ' (' + selectedValues.length + ')'}
        <ChevronDown size={16} />
      </button>
      <div className="fold" aria-hidden={!open}>
        <div>
          {isMulti && <small>Match all selected skills</small>}
          {searchable && (
            <div className="find">
              <Search size={15} aria-hidden="true" />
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
