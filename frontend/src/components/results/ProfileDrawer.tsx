import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  ExternalLink,
  MapPin,
  Loader2,
  RotateCw,
  BriefcaseBusiness,
  GraduationCap,
} from 'lucide-react';
import type { FullProfile, ProfileSummary } from '../../types';
import { fetchProfileById, type Engine } from '../../api/client';
import {
  formatExperience,
  formatSalary,
  formatLocation,
  getCleanSkills,
  skillLabel,
} from '../../utils/formatters';
import { Dialog } from '../common/Dialog';
import { Position } from './ProfileCard';
import { Portrait } from './Portrait';
import { SaveButton, type Selection } from './SaveButton';
import './review.css';

interface Props {
  profile: ProfileSummary;
  profiles: ProfileSummary[];
  engine: Engine;
  selection: Selection;
  onClose: () => void;
  onSelect: (p: ProfileSummary) => void;
  fromShortlist: boolean;
  demo: boolean;
  allowContacts: boolean;
}

function Contacts({ data }: { data: FullProfile }) {
  const email = data.primaryEmail;
  const links = [{ network: 'LinkedIn', url: data.linkedinUrl }, ...(data.socialProfiles ?? [])].filter(
    (link, i, all) =>
      link.url && /^https?:\/\//i.test(link.url) && all.findIndex((other) => other.url === link.url) === i,
  );
  if (!links.length && !email) return null;
  return (
    <section>
      <h3>Contact &amp; Social Profiles</h3>
      <div className="contacts">
        {email && (
          <a href={'mailto:' + encodeURIComponent(email).replace('%40', '@')}>
            <Mail size={15} />
            {email}
          </a>
        )}
        {links.map((link) => (
          <a target="_blank" rel="noopener noreferrer" key={link.url} href={link.url}>
            {link.network || 'Website'}
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </section>
  );
}

function Background({ data }: { data: FullProfile }) {
  return (
    <>
      {!!data.experiences?.length && (
        <section>
          <h3>
            <BriefcaseBusiness size={18} />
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
                <div>{[job.companyName, job.location].filter(Boolean).join(' · ')}</div>
                {job.summary && job.summary !== data.summary && <p>{job.summary}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {!!data.education?.length && (
        <section>
          <h3>
            <GraduationCap size={19} />
            Education
          </h3>
          {data.education.map((edu) => (
            <div key={[edu.schoolName, edu.startDate, edu.endDate].join('/')} className="school">
              <div className="period">
                <h4>{edu.schoolName}</h4>
                <span>{[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}</span>
              </div>
              <div>{[edu.degrees?.join(', '), edu.majors?.join(', ')].filter(Boolean).join(' in ')}</div>
              {edu.gpa && <p>GPA {edu.gpa}</p>}
              {edu.summary && <p>{edu.summary}</p>}
            </div>
          ))}
        </section>
      )}
      {!!data.languages?.length && (
        <section>
          <h3>Languages</h3>
          <p>{data.languages.join(', ')}</p>
        </section>
      )}
      {!!data.certifications?.length && (
        <section>
          <h3>Certifications</h3>
          <p>{data.certifications.join(', ')}</p>
        </section>
      )}
    </>
  );
}

function ProfileBody({
  profile,
  engine,
  allowContacts,
}: Pick<Props, 'profile' | 'engine' | 'allowContacts'>) {
  const [details, setDetails] = useState<FullProfile>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retries the current profile.
  useEffect(() => {
    const controller = new AbortController();
    fetchProfileById(profile.id, engine, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data?.id !== profile.id) throw Error('Profile mismatch');
        setDetails(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [profile.id, engine, attempt]);
  const p = details ?? profile;
  const skills = [...new Set(getCleanSkills(p.skills))];
  return (
    <div className="profile-content">
      <div className="person">
        <Portrait profile={p} />
        <div>
          <h2>{p.fullName}</h2>
          <Position profile={p} query="" />
          <div className="place">
            <MapPin size={14} />
            {formatLocation(p.location)}
          </div>
        </div>
      </div>
      <dl className="essentials">
        <div>
          <dt>Experience</dt>
          <dd>{formatExperience(p.inferredYearsExperience)}</dd>
        </div>
        <div>
          <dt>Estimated salary</dt>
          <dd>{formatSalary(p.inferredSalaryRange)}</dd>
        </div>
        {p.primaryCompanyIndustry && (
          <div>
            <dt>Industry</dt>
            <dd>{p.primaryCompanyIndustry}</dd>
          </div>
        )}
      </dl>
      {error ? (
        <div role="alert" className="detail-error">
          Couldn’t load the full profile.
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setError(false);
              setAttempt((n) => n + 1);
            }}
          >
            <RotateCw size={15} />
            Retry details
          </button>
        </div>
      ) : (
        !details && (
          <p role="status" className="row">
            <Loader2 className="spinner" size={16} />
            Loading profile…
          </p>
        )
      )}
      {details?.summary && (
        <section>
          <h3>Overview</h3>
          <p>{details.summary}</p>
        </section>
      )}
      {!!skills.length && (
        <section>
          <h3>
            Skills <span>{skills.length}</span>
          </h3>
          <div className="skill-set">
            {skills.map((s) => (
              <span className="skill" key={s}>
                {skillLabel(s)}
              </span>
            ))}
          </div>
        </section>
      )}
      {details && <Background data={details} />}
      {details && allowContacts && <Contacts data={details} />}
    </div>
  );
}

export function ProfileDrawer({
  profile,
  profiles,
  engine,
  onSelect,
  onClose,
  selection,
  fromShortlist,
  demo,
  allowContacts,
}: Props) {
  // Keep the original reading order even if someone is unsaved during review.
  const [queue] = useState(profiles);
  const index = queue.findIndex((item) => item.id === profile.id);
  const previous = queue[index - 1],
    next = index < 0 ? undefined : queue[index + 1];
  return (
    <Dialog drawer label={profile.fullName} onClose={onClose}>
      <div className="profile-panel">
        <header>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close profile">
            <X size={20} />
          </button>
          <span>{demo ? 'Synthetic profile' : 'Candidate profile'}</span>
          <SaveButton selection={selection} profile={profile} />
        </header>
        <ProfileBody
          key={profile.id}
          profile={profile}
          engine={engine}
          allowContacts={!demo && allowContacts}
        />
        {index >= 0 && (
          <footer>
            <button
              type="button"
              className="btn-secondary"
              aria-label="Previous candidate"
              aria-disabled={!previous}
              onClick={() => previous && onSelect(previous)}
            >
              <ChevronLeft size={17} />
              <span>Previous</span>
            </button>
            <div aria-live="polite" aria-atomic="true">
              <span className="sr-only">{profile.fullName}, </span>
              {index + 1} of {queue.length}
              <small>{fromShortlist ? 'Shortlist review' : 'On this page'}</small>
            </div>
            <button
              type="button"
              className="btn-primary"
              aria-label="Next candidate"
              aria-disabled={!next}
              onClick={() => next && onSelect(next)}
            >
              <span>Next</span>
              <ChevronRight size={17} />
            </button>
          </footer>
        )}
      </div>
    </Dialog>
  );
}
