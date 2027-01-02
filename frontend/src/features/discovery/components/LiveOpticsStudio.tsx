import type { RefObject } from 'react';
import { FlutedPrismArt } from '../../../components/ui/FlutedPrismArt';
import {
  formatCompactExperience,
  formatCompactSalary,
  formatIndustry,
  formatLocation,
  getCleanSkills,
  skillLabel,
} from '../../../lib/helpers/formatters';
import type { Engine, ProfileSummary } from '../../../lib/models';
import { useProfileQuery } from '../../../lib/queries/profile.query';

interface LiveOpticsStudioProps {
  profile: ProfileSummary | null;
  engine: Engine;
  required: string[];
  onInspect: (profile: ProfileSummary) => void;
  studioRef: RefObject<HTMLElement>;
}

/**
 * Sticky Specimen Studio beside desktop list results (>= 1280px).
 * Uses <aside> (never <article>) and avoids duplicate "View profile <name>" or
 * "Save <name>" aria-labels so strict E2E uniqueness invariants stay intact.
 * Uses headings "Work Experience" and "Education" (distinct from ProfileDrawer's
 * "Work Experience Timeline") to keep drawer assertions unambiguous.
 */
export function LiveOpticsStudio({ profile, engine, required, onInspect, studioRef }: LiveOpticsStudioProps) {
  if (!profile) return null;
  return (
    <StudioContent
      key={profile.id}
      profile={profile}
      engine={engine}
      required={required}
      onInspect={onInspect}
      studioRef={studioRef}
    />
  );
}

function StudioContent({
  profile,
  engine,
  required,
  onInspect,
  studioRef,
}: {
  profile: ProfileSummary;
  engine: Engine;
  required: string[];
  onInspect: (profile: ProfileSummary) => void;
  studioRef: RefObject<HTMLElement>;
}) {
  const { details } = useProfileQuery(profile.id, engine);
  const data = details ?? profile;
  const skills = [...new Set(getCleanSkills(data.skills))].slice(0, 6);
  const industry = formatIndustry(data.primaryCompanyIndustry);
  const salary = formatCompactSalary(data.inferredSalaryRange);
  const exp = formatCompactExperience(data.inferredYearsExperience);
  const location = formatLocation(data.location);
  const jobs = details?.experiences?.slice(0, 2) ?? [];
  const edu = details?.education?.[0];

  return (
    <aside ref={studioRef} className="optics-studio" aria-label="Selected specimen preview">
      <div className="optics-studio__cap">
        <FlutedPrismArt variant="studio" />
      </div>

      <div className="optics-studio__body">
        <div className="optics-studio__header">
          <div className="optics-studio__name">{data.fullName}</div>
          <div className="optics-studio__role">
            {data.primaryJobTitle || 'Role not specified'}
            {data.primaryCompanyName && data.primaryCompanyName !== 'Unknown Organization'
              ? ` at ${data.primaryCompanyName}`
              : ''}
          </div>
          {location !== 'Location not listed' && location !== 'Unknown Location' && (
            <div className="optics-studio__loc">{location}</div>
          )}
        </div>

        <dl className="optics-studio__specs">
          <div>
            <dt className="sr-only">Experience</dt>
            <dd>{exp}</dd>
          </div>
          {salary && (
            <div>
              <dt className="sr-only">Salary band</dt>
              <dd>{salary}</dd>
            </div>
          )}
          {industry && (
            <div>
              <dt className="sr-only">Industry</dt>
              <dd className="optics-studio__industry">{industry}</dd>
            </div>
          )}
        </dl>

        {jobs.length > 0 && (
          <div className="optics-studio__section">
            <h4>Work Experience</h4>
            <ol className="optics-studio__timeline">
              {jobs.map((job) => (
                <li key={[job.title, job.companyName, job.startDate, job.endDate].join('/')}>
                  <span className="mono optics-studio__dates">
                    {[
                      job.startDate?.slice(0, 4),
                      job.endDate?.slice(0, 4) || (job.isPrimary ? 'Present' : ''),
                    ]
                      .filter(Boolean)
                      .join('–') || '—'}
                  </span>
                  <span className="optics-studio__entry">
                    <strong>{job.companyName}</strong>
                    {job.title ? ` — ${job.title}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {edu && (
          <div className="optics-studio__section">
            <h4>Education</h4>
            <p className="optics-studio__edu">
              {[edu.degrees?.join(', '), edu.majors?.join(', ')].filter(Boolean).join(' ')}
              {edu.schoolName ? ` — ${edu.schoolName}` : ''}
            </p>
          </div>
        )}

        {skills.length > 0 && (
          <div className="optics-studio__skills">
            {skills.map((s, idx) => {
              const isMatched = required.includes(s);
              const isSoft = !isMatched && idx < 2;
              return (
                <span
                  key={s}
                  className={
                    isMatched ? 'skill skill--solid-sage' : isSoft ? 'skill skill--sage-soft' : 'skill'
                  }
                >
                  {skillLabel(s)}
                </span>
              );
            })}
          </div>
        )}

        <button type="button" className="btn-primary optics-studio__cta" onClick={() => onInspect(profile)}>
          Inspect full dossier
        </button>
      </div>
    </aside>
  );
}
