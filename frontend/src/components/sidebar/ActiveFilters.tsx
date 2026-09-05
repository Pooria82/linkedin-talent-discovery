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
  const [removingId, setRemovingId] = React.useState<string | null>(null);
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
      chips.push({ key: 'skills', label: `Skill: ${skill}`, value: skill, id: `skill-${skill}` });
    });
  }
  if (
    (filters.minExperience !== undefined && filters.minExperience > 0) ||
    (filters.maxExperience !== undefined && filters.maxExperience < 30)
  ) {
    const min = filters.minExperience || 0;
    const max = filters.maxExperience !== undefined && filters.maxExperience < 30 ? `${filters.maxExperience} yrs` : '30+ yrs';
    chips.push({ key: 'minExperience', label: `Exp: ${min} - ${max}`, id: 'experience' });
  }

  const hasChips = chips.length > 0;

  const handleChipRemove = (key: keyof SearchParams, value?: string, id?: string) => {
    if (id) setRemovingId(id);
    setTimeout(() => {
      onRemoveFilter(key, value);
      setRemovingId(null);
    }, 150);
  };

  return (
    <div className={`active-filters-collapse ${hasChips ? 'is-open' : ''}`}>
      <div className="active-filters-inner">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.6rem 0.8rem',
            background: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            Active:
          </span>

          {chips.map((chip) => {
            const isRemoving = removingId === chip.id;
            return (
              <span
                key={chip.id}
                className={`badge badge-blue chip-animate ${isRemoving ? 'chip-exit' : ''}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.22rem 0.55rem',
                  fontSize: '0.72rem',
                  borderRadius: 'var(--radius-full)',
                  transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
                  opacity: isRemoving ? 0 : 1,
                  transform: isRemoving ? 'scale(0.8)' : 'scale(1)',
                }}
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={() => handleChipRemove(chip.key, chip.value, chip.id)}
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
            );
          })}

          <button
            type="button"
            onClick={onClearAll}
            className="btn-ghost"
            style={{
              fontSize: '0.72rem',
              padding: '0.2rem 0.45rem',
              color: 'var(--text-muted)',
              marginLeft: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <RotateCcw size={11} />
            <span>Clear all</span>
          </button>
        </div>
      </div>
    </div>
  );
};
