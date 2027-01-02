import { type CSSProperties, useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface ExperienceSliderProps {
  minExperience?: number;
  maxExperience?: number;
  onChange: (min?: number, max?: number) => void;
  inline?: boolean;
}

const presets = [
  [0, 2],
  [3, 7],
  [8, 12],
  [13, 30],
];

export function ExperienceSlider({
  minExperience: min = 0,
  maxExperience: max = 30,
  onChange,
  inline = false,
}: ExperienceSliderProps) {
  const [open, setOpen] = useState(true);
  function change(low: number, high: number) {
    onChange(low || undefined, high === 30 ? undefined : high);
  }

  if (inline) {
    return (
      <section className="facet-exp-inline" aria-label="Experience">
        <span className="facet-exp-inline__label">Exp</span>
        <span className="mono facet-exp-inline__val">
          {min}–{max === 30 ? '30+' : max}y
        </span>
        <div
          className="range range--inline"
          style={{ '--low': (min / 30) * 100 + '%', '--high': (max / 30) * 100 + '%' } as CSSProperties}
        >
          <span />
          <input
            type="range"
            name="minExperience"
            aria-label="Minimum years"
            min={0}
            max={30}
            value={min}
            onChange={(e) => change(Math.min(max, Number(e.target.value)), max)}
          />
          <input
            type="range"
            name="maxExperience"
            aria-label="Maximum years"
            min={0}
            max={30}
            value={max}
            onChange={(e) => change(min, Math.max(min, Number(e.target.value)))}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="facet experience">
      <button type="button" className="facet-title" aria-expanded={open} onClick={() => setOpen(!open)}>
        Experience
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div className="fold" aria-hidden={!open}>
        <div>
          <div className="experience-options">
            <div className="bounds">
              <span>{min} yrs</span>
              <span>{max === 30 ? '30+' : max} yrs</span>
            </div>
            <div
              className="range"
              style={{ '--low': (min / 30) * 100 + '%', '--high': (max / 30) * 100 + '%' } as CSSProperties}
            >
              <span />
              <input
                type="range"
                name="minExperience"
                aria-label="Minimum years"
                min={0}
                max={30}
                value={min}
                onChange={(e) => change(Math.min(max, Number(e.target.value)), max)}
              />
              <input
                type="range"
                name="maxExperience"
                aria-label="Maximum years"
                min={0}
                max={30}
                value={max}
                onChange={(e) => change(min, Math.max(min, Number(e.target.value)))}
              />
            </div>
            <div className="presets">
              {presets.map(([a, b]) => {
                const pressed = a === min && b === max;
                return (
                  <button
                    type="button"
                    key={a}
                    aria-pressed={pressed}
                    aria-label={(b === 30 ? a + '+' : a + '–' + b) + ' years'}
                    onClick={() => (pressed ? change(0, 30) : change(a, b))}
                  >
                    {b === 30 ? a + '+' : a + '–' + b}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
