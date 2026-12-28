import './filters.css';
import { SalaryRange } from './SalaryRange';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { FacetsResponse } from '../../types';
import type { SearchParams } from '../../api/client';
import { ExperienceSlider } from './ExperienceSlider';
import { FacetGroup } from './FacetGroup';

interface Props {
  facets?: FacetsResponse['facets'];
  filters: SearchParams;
  onFilterChange: (filters: Partial<SearchParams>) => void;
  onSkill: (skill: string) => void;
  onClearAll: () => void;
  onClose?: () => void;
}
export function filterCount(f: SearchParams) {
  return (
    [
      f.jobTitle,
      f.company,
      f.country,
      f.industry,
      f.salaryMin !== undefined || f.salaryMax !== undefined,
      (f.minExperience ?? 0) > 0 || (f.maxExperience ?? 30) < 30,
    ].filter(Boolean).length + (f.skills?.length ?? 0)
  );
}

export function FacetedSidebar({ facets, filters: f, onFilterChange, onClearAll, onClose, onSkill }: Props) {
  const groups = [
    ['Job Title', 'jobTitle', facets?.jobTitles],
    ['Company', 'company', facets?.companies],
    ['Industry', 'industry', facets?.industries],
    ['Location', 'country', facets?.countries],
  ] as const;
  return (
    <aside aria-label="Candidate filters">
      <header className="filter-head">
        <SlidersHorizontal size={17} />
        <h2>Filters</h2>
        <button type="button" className="btn-ghost" onClick={onClearAll} disabled={!filterCount(f)}>
          <RotateCcw size={14} /> Reset
        </button>
        {onClose && (
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Close filters">
            <X size={20} />
          </button>
        )}
      </header>
      <div className="filter-body">
        <FacetGroup
          title="Skills"
          buckets={facets?.skills || []}
          selectedValues={f.skills || []}
          onToggle={onSkill}
          initialLimit={5}
          searchable
          defaultOpen
          isMulti
        />
        <ExperienceSlider
          minExperience={f.minExperience}
          maxExperience={f.maxExperience}
          onChange={(minExperience, maxExperience) =>
            onFilterChange({ minExperience, maxExperience, page: 1 })
          }
        />
        <SalaryRange filters={f} onChange={onFilterChange} />
        {groups.map(([title, key, values]) => (
          <FacetGroup
            key={key}
            title={title}
            buckets={values || []}
            selectedValues={f[key] ? [f[key]] : []}
            onToggle={(value) => onFilterChange({ [key]: f[key] === value ? undefined : value, page: 1 })}
            searchable
          />
        ))}
      </div>
    </aside>
  );
}
