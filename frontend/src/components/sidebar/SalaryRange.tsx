import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SearchParams } from '../../api/client';

interface Props {
  filters: SearchParams;
  onChange: (filters: SearchParams) => void;
}
export function SalaryRange({ filters: { salaryMin, salaryMax }, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  function apply(min?: number, max?: number) {
    const invalid = (min ?? 0) > (max ?? 1e9);
    setError(invalid);
    if (!invalid) onChange({ salaryMin: min || undefined, salaryMax: max, page: 1 });
  }
  return (
    <section className="facet salary">
      <button className="facet-title" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Salary range
        <ChevronDown size={16} />
      </button>
      <div className="fold" aria-hidden={!open}>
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
