import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { SearchParams } from '../../api/client';

interface ActiveFiltersProps {
  filters: SearchParams;
  onRemoveFilter: (key: keyof SearchParams, value?: string) => void;
  onClearAll: () => void;
}

export const ActiveFilters: React.FC<ActiveFiltersProps> = ({
  filters,
  onRemoveFilter,
  onClearAll,
}) => {
  const chips: { key: keyof SearchParams; label: string; value?: string }[] = [];

  if (filters.jobTitle) {
    chips.push({ key: 'jobTitle', label: `Role: ${filters.jobTitle}` });
  }
  if (filters.company) {
    chips.push({ key: 'company', label: `Company: ${filters.company}` });
  }
  if (filters.industry) {
    chips.push({ key: 'industry', label: `Industry: ${filters.industry}` });
  }
  if (filters.country) {
    chips.push({ key: 'country', label: `Location: ${filters.country}` });
  }
  if (filters.skills && filters.skills.length > 0) {
    filters.skills.forEach((skill) => {
      chips.push({ key: 'skills', label: `Skill: ${skill}`, value: skill });
    });
  }
  if (
    (filters.minExperience !== undefined && filters.minExperience > 0) ||
    (filters.maxExperience !== undefined && filters.maxExperience < 30)
  ) {
    const min = filters.minExperience || 0;
    const max = filters.maxExperience !== undefined && filters.maxExperience < 30 ? `${filters.maxExperience} yrs` : '30+ yrs';
    chips.push({ key: 'minExperience', label: `Exp: ${min} - ${max}` });
  }

  if (chips.length === 0) return null;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '0.6rem 0.8rem',
        background: 'var(--bg-tertiary)',
        borderRadius: 'var(--radius-md)',
        marginBottom: '1rem',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
        Active Filters:
      </span>

      {chips.map((chip, idx) => (
        <span
          key={`${chip.key}-${chip.value || idx}`}
          className="badge badge-blue chip-animate"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.25rem 0.6rem',
            fontSize: '0.75rem',
            borderRadius: 'var(--radius-full)',
          }}
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key, chip.value)}
            style={{
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: 0,
            }}
            title="Remove filter"
          >
            <X size={12} />
          </button>
        </span>
      ))}

      <button
        type="button"
        onClick={onClearAll}
        className="btn-ghost"
        style={{
          fontSize: '0.75rem',
          padding: '0.2rem 0.5rem',
          color: 'var(--text-muted)',
          marginLeft: 'auto',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.3rem',
        }}
      >
        <RotateCcw size={12} />
        <span>Clear all</span>
      </button>
    </div>
  );
};
