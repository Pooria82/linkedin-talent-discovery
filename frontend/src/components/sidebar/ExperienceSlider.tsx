import type React from 'react';
import { useState } from 'react';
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
    { label: '0 - 2 yrs', min: 0, max: 2 },
    { label: '3 - 7 yrs', min: 3, max: 7 },
    { label: '8 - 12 yrs', min: 8, max: 12 },
    { label: '13+ yrs', min: 13, max: 30 },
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

  const hasFilter =
    (minExperience !== undefined && minExperience > 0) || (maxExperience !== undefined && maxExperience < 30);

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
      <div
        style={isOpen ? undefined : { display: 'none' }}
        className={`accordion-collapse ${isOpen ? 'is-open' : ''}`}
      >
        <div className="accordion-inner" style={{ paddingTop: '0.5rem' }}>
          {/* Preset Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.25rem' }}>
            {presets.map((p) => {
              const isActive = minExperience === p.min && maxExperience === p.max;
              return (
                <button
                  key={p.label}
                  aria-pressed={isActive}
                  type="button"
                  onClick={() => onChange(p.min === 0 ? undefined : p.min, p.max === 30 ? undefined : p.max)}
                  style={{
                    background: isActive ? 'var(--accent-active)' : 'var(--bg-secondary)',
                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                    border: isActive ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                    borderRadius: '20px',
                    padding: '0.3rem 0.75rem',
                    fontSize: '0.75rem',
                    fontWeight: isActive ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = 'var(--bg-tertiary)';
                      e.currentTarget.style.borderColor = 'var(--text-muted)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.background = 'var(--bg-secondary)';
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    }
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Dual Range Slider (CSS Trick) */}
          <div style={{ position: 'relative', height: '40px', padding: '0 0.5rem', marginBottom: '0.5rem' }}>
            <div style={{ position: 'relative', height: '100%' }}>
              {/* Track Background */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  right: 0,
                  height: '4px',
                  background: 'var(--bg-tertiary)',
                  borderRadius: '4px',
                  transform: 'translateY(-50%)',
                }}
              />

              {/* Active Track */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  height: '4px',
                  background: 'var(--accent-primary)',
                  borderRadius: '4px',
                  transform: 'translateY(-50%)',
                  left: `${(minExperience / 30) * 100}%`,
                  right: `${100 - (maxExperience / 30) * 100}%`,
                }}
              />

              {/* Min Input */}
              <input
                type="range"
                min={0}
                max={30}
                aria-label="Minimum years"
                value={minExperience}
                onChange={handleMinChange}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  width: '100%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  pointerEvents: 'none',
                  WebkitAppearance: 'none',
                  zIndex: minExperience > 28 ? 4 : 3,
                }}
                className="dual-slider"
              />

              {/* Max Input */}
              <input
                type="range"
                min={0}
                max={30}
                aria-label="Maximum years"
                aria-valuetext={maxExperience === 30 ? 'No maximum' : String(maxExperience)}
                value={maxExperience}
                onChange={handleMaxChange}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  width: '100%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  pointerEvents: 'none',
                  WebkitAppearance: 'none',
                  zIndex: 2,
                }}
                className="dual-slider"
              />
            </div>

            {/* Labels */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>0 yrs</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                30+ yrs
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
