import type React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';
import { skillLabel } from '../../../lib/helpers/formatters';
import type { SearchParams } from '../../../lib/models';

interface ActiveFiltersProps {
  filters: SearchParams;
  onRemoveFilter: (key: keyof SearchParams, value?: string) => void;
  onClearAll: () => void;
}

export const ActiveFilters: React.FC<ActiveFiltersProps> = ({ filters, onRemoveFilter, onClearAll }) => {
  const chips: { key: keyof SearchParams; label: string; value?: string; id: string }[] = [];

  if (filters.jobTitle) {
    chips.push({ key: 'jobTitle', label: `Role: ${filters.jobTitle}`, id: 'jobTitle' });
  }
  if (filters.company) {
    chips.push({ key: 'company', label: `Company: ${filters.company}`, id: 'company' });
  }
  if (filters.industry) {
    chips.push({ key: 'industry', label: `Industry: ${filters.industry}`, id: 'industry' });
  }
  if (filters.country) {
    chips.push({ key: 'country', label: `Location: ${filters.country}`, id: 'country' });
  }
  if (filters.skills && filters.skills.length > 0) {
    filters.skills.forEach((skill) => {
      chips.push({ key: 'skills', label: `Skill: ${skillLabel(skill)}`, value: skill, id: `skill-${skill}` });
    });
  }
  if (
    (filters.minExperience !== undefined && filters.minExperience > 0) ||
    (filters.maxExperience !== undefined && filters.maxExperience < 30)
  ) {
    const min = filters.minExperience || 0;
    const max =
      filters.maxExperience !== undefined && filters.maxExperience < 30
        ? `${filters.maxExperience} yrs`
        : '30+ yrs';
    chips.push({ key: 'minExperience', label: `Exp: ${min} - ${max}`, id: 'experience' });
  }
  if (filters.salaryMin !== undefined || filters.salaryMax !== undefined) {
    const dollars = (n: number) => '$' + n.toLocaleString('en-US');
    const low = dollars(filters.salaryMin ?? 0);
    const range = filters.salaryMax === undefined ? low + '+' : low + ' \u2013 ' + dollars(filters.salaryMax);
    chips.push({ key: 'salaryMin', label: 'Salary: ' + range, id: 'salary' });
  }
  if (!chips.length) return null;

  return (
    <div className="row chips">
      {chips.map((chip) => (
        <button
          type="button"
          key={chip.id}
          className="chip-btn"
          aria-label={'Remove ' + chip.label}
          onClick={() => onRemoveFilter(chip.key, chip.value)}
        >
          <Badge tone="sage">
            {chip.label}
            <X size={13} aria-hidden="true" />
          </Badge>
        </button>
      ))}
      <button type="button" className="btn-ghost" onClick={onClearAll}>
        <RotateCcw size={13} aria-hidden="true" />
        Clear filters
      </button>
    </div>
  );
};
