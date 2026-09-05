import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface ExperienceSliderProps {
  minExperience?: number;
  maxExperience?: number;
  onChange: (min?: number, max?: number) => void;
}

export const ExperienceSlider: React.FC<ExperienceSliderProps> = ({
  minExperience = 0,
  maxExperience = 30,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  const presets = [
    { label: 'All', min: 0, max: 30 },
    { label: '< 3 yrs', min: 0, max: 3 },
    { label: '3 - 7 yrs', min: 3, max: 7 },
    { label: '8 - 12 yrs', min: 8, max: 12 },
    { label: '12+ yrs', min: 12, max: 30 },
  ];

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const newMin = Math.min(val, maxExperience);
    onChange(newMin === 0 ? undefined : newMin, maxExperience === 30 ? undefined : maxExperience);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const newMax = Math.max(val, minExperience);
    onChange(minExperience === 0 ? undefined : minExperience, newMax === 30 ? undefined : newMax);
  };

  const hasFilter = (minExperience !== undefined && minExperience > 0) || (maxExperience !== undefined && maxExperience < 30);

  return (
    <div
      style={{
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.85rem',
        marginBottom: '0.85rem',
      }}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          background: 'none',
          border: 'none',
          padding: '0.4rem 0.2rem',
          borderRadius: 'var(--radius-xs)',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontWeight: 600,
          fontSize: '0.875rem',
          textAlign: 'left',
          transition: 'color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--accent-primary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--text-primary)';
        }}
        aria-expanded={isOpen}
      >
        <span>Experience</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span
            style={{
              fontSize: '0.72rem',
              color: hasFilter ? '#ffffff' : 'var(--accent-primary)',
              background: hasFilter ? 'var(--accent-primary)' : 'var(--badge-blue-bg)',
              fontWeight: 600,
              padding: '0.15rem 0.45rem',
              borderRadius: 'var(--radius-sm)',
              transition: 'all 0.15s ease',
            }}
          >
            {minExperience} - {maxExperience >= 30 ? '30+ yrs' : `${maxExperience} yrs`}
          </span>
          <ChevronDown
            size={16}
            className={`accordion-chevron ${isOpen ? 'is-open' : ''}`}
            style={{ color: 'var(--text-muted)' }}
          />
        </div>
      </button>

      {/* Animated Accordion Body */}
      <div className={`accordion-collapse ${isOpen ? 'is-open' : ''}`}>
        <div className="accordion-inner" style={{ paddingTop: '0.5rem' }}>
          {/* Preset Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.75rem' }}>
            {presets.map((p) => {
              const isActive = minExperience === p.min && maxExperience === p.max;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onChange(p.min === 0 ? undefined : p.min, p.max === 30 ? undefined : p.max)}
                  style={{
                    background: isActive ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-xs)',
                    padding: '0.2rem 0.45rem',
                    fontSize: '0.7rem',
                    fontWeight: isActive ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', width: '28px' }}>Min</span>
              <input
                type="range"
                min={0}
                max={25}
                value={minExperience}
                onChange={handleMinChange}
                style={{ flex: 1, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', width: '30px', textAlign: 'right' }}>
                {minExperience}y
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', width: '28px' }}>Max</span>
              <input
                type="range"
                min={5}
                max={30}
                value={maxExperience}
                onChange={handleMaxChange}
                style={{ flex: 1, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', width: '30px', textAlign: 'right' }}>
                {maxExperience >= 30 ? '30+' : `${maxExperience}y`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
