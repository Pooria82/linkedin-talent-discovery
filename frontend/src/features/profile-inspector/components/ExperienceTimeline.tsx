import { BriefcaseBusiness } from 'lucide-react';
import type { FullProfile } from '../../../lib/models';

export function ExperienceTimeline({ data }: { data: FullProfile }) {
  if (!data.experiences?.length) return null;
  return (
    <section>
      <h3>
        <BriefcaseBusiness size={17} aria-hidden="true" />
        Work Experience Timeline
      </h3>
      <ol className="history">
        {data.experiences.map((job) => (
          <li
            key={[job.title, job.companyName, job.startDate, job.endDate].join('/')}
            data-current={job.isPrimary}
          >
            <div className="period">
              <h4>{job.title}</h4>
              {(job.startDate || job.endDate) && (
                <span>
                  {[job.startDate, job.endDate || (job.isPrimary ? 'Present' : '')]
                    .filter(Boolean)
                    .join(' – ')}
                </span>
              )}
            </div>
            <div>{[job.companyName, job.location].filter(Boolean).join(', ')}</div>
            {job.summary && job.summary !== data.summary && <p>{job.summary}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
