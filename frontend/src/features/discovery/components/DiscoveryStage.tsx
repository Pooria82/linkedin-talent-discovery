import { FlutedPrismArt } from '../../../components/ui/FlutedPrismArt';
import type { SearchParams, SearchResponse } from '../../../lib/models';

export type Discover = (filters?: SearchParams) => void;

const presets: [string, SearchParams][] = [
  ['Python + SQL', { skills: ['python', 'sql'] }],
  ['Frontend · React', { jobTitle: 'Frontend Engineer' }],
  ['10+ years', { minExperience: 10 }],
  ['Product Designers', { jobTitle: 'Product Designer' }],
  ['Docker', { skills: ['docker'] }],
];

export function Presets({ discover }: { discover: Discover }) {
  return (
    <div className="presets-row">
      {presets.map(([label, criteria]) => (
        <button type="button" key={label} onClick={() => discover(criteria)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function DiscoveryStage({
  discover,
  response,
  theme = 'dark',
}: {
  discover: Discover;
  response: SearchResponse | null;
  theme?: string;
}) {
  return (
    <section className="wrap banner" aria-label="Discover talent">
      <div className="banner__copy">
        <h1>Find the skills that matter.</h1>
        <p>Search full profiles and narrow your shortlist by role, skills and experience.</p>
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
      </div>
      <div className="banner__art">
        {theme === 'light' ? (
          <FlutedPrismArt variant="banner" className="banner__sculpture" />
        ) : (
          <FlutedPrismArt variant="studio" className="banner__studio" />
        )}
      </div>
    </section>
  );
}
