import type { SearchResponse } from '../../types';
import { ArrowUpRight } from 'lucide-react';
import type { SearchParams } from '../../api/client';

export type Discover = (filters?: SearchParams) => void;
const presets: [string, SearchParams][] = [
  ['Python + SQL', { skills: ['python', 'sql'] }],
  ['Frontend · React', { jobTitle: 'Frontend Engineer' }],
  ['10+ years', { minExperience: 10 }],
  ['Product Designers', { jobTitle: 'Product Designer' }],
  ['Platform & Docker', { skills: ['docker'] }],
];
export function Presets({ discover }: { discover: Discover }) {
  return (
    <div className="presets-row">
      {presets.map(([label, criteria]) => (
        <button type="button" key={label} onClick={() => discover(criteria)}>
          {label}
          <ArrowUpRight size={14} />
        </button>
      ))}
    </div>
  );
}
export function CompassArt() {
  return (
    <svg className="compass-art" viewBox="0 0 360 360" aria-hidden="true" fill="none">
      <g stroke="currentColor">
        {[94, 115, 148, 174].map((r) => (
          <circle key={r} cx="180" cy="180" r={r} opacity={r === 115 ? 0.7 : 0.26} />
        ))}
        <circle cx="180" cy="180" r="104" strokeWidth="7" strokeDasharray="1.5 9.39" />
        <path d="M180 6v60m0 228v60M6 180h60m228 0h60" opacity=".55" />
      </g>
      <g className="orbit" fill="#998bff">
        <circle cx="180" cy="32" r="6" />
        <circle cx="32" cy="180" r="4" />
        <circle cx="354" cy="180" r="5" />
      </g>
      <g transform="translate(180 180) rotate(39)">
        <g className="needle">
          <path fill="#b9aeff" d="M0 -94 -30 6 0 0Z" />
          <path fill="#998bff" d="M0 -94 30 6 0 0Z" />
          <path fill="#5540c8" d="M0 94 -30 6 0 0Z" />
          <path fill="#7560f1" d="M0 94 30 6 0 0Z" />
          <circle r="9" fill="#e2deff" stroke="#5540c8" strokeWidth="3" />
        </g>
      </g>
    </svg>
  );
}

export function Discovery({ discover, response }: { discover: Discover; response: SearchResponse | null }) {
  return (
    <section className="wrap banner" aria-label="Discover talent">
      <div>
        <h1>
          Find the skills that <em>matter.</em>
        </h1>
        <p>Search full profiles and narrow your shortlist by role, skills and experience.</p>
      </div>
      <dl>
        {[
          [response?.pagination.totalItems, 'Profiles'],
          [response?.facets?.jobTitles?.length, 'Roles'],
          [response?.facets?.countries.length, 'Countries'],
        ].map(([n, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <Presets discover={discover} />
      <CompassArt />
    </section>
  );
}
