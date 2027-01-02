import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SearchParams } from '../../../lib/models';

interface SalaryRangeProps {
  filters: SearchParams;
  onChange: (filters: SearchParams) => void;
  inline?: boolean;
}

export function SalaryRange({
  filters: { salaryMin, salaryMax },
  onChange,
  inline = false,
}: SalaryRangeProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const wrapRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!inline || !open) return;
    function dismiss(e: Event) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', onKey);
    };
  }, [inline, open]);

  function apply(min?: number, max?: number) {
    const invalid = (min ?? 0) > (max ?? 1e9);
    setError(invalid);
    if (!invalid) onChange({ salaryMin: min || undefined, salaryMax: max, page: 1 });
  }

  const active = salaryMin !== undefined || salaryMax !== undefined;

  return (
    <section
      ref={wrapRef}
      className={inline ? 'facet facet--popover salary' : 'facet salary'}
      data-open={open ? 'true' : 'false'}
    >
      <button className="facet-title" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Salary range{active ? ' (1)' : ''}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className={inline ? 'facet-popover' : 'fold'} aria-hidden={!open}>
        <div>
          <form
            key={[salaryMin, salaryMax].join('-')}
            onChange={() => setError(false)}
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              apply(
                Number(values.get('minimum')),
                values.get('maximum') ? Number(values.get('maximum')) : undefined,
              );
            }}
          >
            <small>Full estimated range in USD</small>
            <div className="presets">
              {[0, 70, 90, 110].map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={(salaryMin ?? 0) === k * 1000 && salaryMax === undefined}
                  onClick={(e) => {
                    e.currentTarget.form?.reset();
                    apply(k * 1000);
                  }}
                >
                  {k ? '$' + k + 'k+' : 'Any'}
                </button>
              ))}
            </div>
            <div className="bounds">
              <label>
                Minimum
                <input
                  name="minimum"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="1000000000"
                  placeholder="0"
                  defaultValue={salaryMin}
                />
              </label>
              <label>
                Maximum
                <input
                  name="maximum"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="1000000000"
                  placeholder="Any"
                  defaultValue={salaryMax}
                  aria-invalid={error}
                />
              </label>
            </div>
            {error && <p role="alert">Maximum must equal or exceed minimum.</p>}
            <button type="submit" className="btn-secondary">
              Apply salary
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
