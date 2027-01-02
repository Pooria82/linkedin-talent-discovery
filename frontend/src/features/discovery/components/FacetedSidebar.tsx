import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { FacetsResponse, SearchParams } from '../../../lib/models';
import { filterCount } from '../../../lib/validations/search.validation';
import { ExperienceSlider } from './ExperienceSlider';
import { FacetGroup } from './FacetGroup';
import { SalaryRange } from './SalaryRange';

interface FacetedSidebarProps {
  facets?: FacetsResponse['facets'];
  filters: SearchParams;
  onFilterChange: (filters: Partial<SearchParams>) => void;
  onSkill: (skill: string) => void;
  onClearAll: () => void;
  onClose?: () => void;
  layout?: 'ribbon' | 'sheet';
}

export function FacetedSidebar({
  facets,
  filters: f,
  onFilterChange,
  onClearAll,
  onClose,
  onSkill,
  layout = 'ribbon',
}: FacetedSidebarProps) {
  const groups = [
    ['Job Title', 'jobTitle', facets?.jobTitles],
    ['Company', 'company', facets?.companies],
    ['Industry', 'industry', facets?.industries],
    ['Location', 'country', facets?.countries],
  ] as const;

  const isRibbon = layout === 'ribbon';

  if (isRibbon) {
    return (
      <aside className="filter-ribbon" aria-label="Candidate filters">
        <div className="filter-ribbon__row">
          <FacetGroup
            title="Skills"
            buckets={facets?.skills || []}
            selectedValues={f.skills || []}
            onToggle={onSkill}
            initialLimit={6}
            searchable
            defaultOpen
            isMulti
            inline
          />
        </div>
        <div className="filter-ribbon__row filter-ribbon__controls">
          <ExperienceSlider
            minExperience={f.minExperience}
            maxExperience={f.maxExperience}
            onChange={(minExperience, maxExperience) =>
              onFilterChange({ minExperience, maxExperience, page: 1 })
            }
            inline
          />
          <SalaryRange filters={f} onChange={onFilterChange} inline />
          {groups.map(([title, key, values]) => (
            <FacetGroup
              key={key}
              title={title}
              buckets={values || []}
              selectedValues={f[key] ? [f[key]] : []}
              onToggle={(value) => onFilterChange({ [key]: f[key] === value ? undefined : value, page: 1 })}
              searchable
              inline
            />
          ))}
          <button
            type="button"
            className="btn-ghost ribbon-reset"
            onClick={onClearAll}
            disabled={!filterCount(f)}
          >
            <RotateCcw size={13} aria-hidden="true" /> Reset
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside aria-label="Candidate filters">
      <header className="filter-head">
        <SlidersHorizontal size={15} aria-hidden="true" />
        <h2>Filters</h2>
        <button type="button" className="btn-ghost" onClick={onClearAll} disabled={!filterCount(f)}>
          <RotateCcw size={13} aria-hidden="true" /> Reset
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
