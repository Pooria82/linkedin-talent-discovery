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
import { fetchProfileById, ProfileNotFound, type Engine } from '../../api/client';
import {
  formatExperience,
  formatSalary,
  formatLocation,
  getCleanSkills,
  skillLabel,
} from '../../utils/formatters';
import { CopyLink } from '../common/Toast';
import { profilePath } from '../../routes';
import { Dialog } from '../common/Dialog';
import { Position } from './ProfileCard';
import { Portrait } from './Portrait';
import { SaveButton, type Selection } from './SaveButton';
import './review.css';

interface Props {
  summary?: ProfileSummary;
  id: string;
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
  details,
  allowContacts,
  error,
  retry,
}: {
  profile: ProfileSummary;
  details?: FullProfile;
  allowContacts: boolean;
  error: boolean;
  retry: () => void;
}) {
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
          <button type="button" className="btn-secondary" onClick={retry}>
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
  id,
  summary,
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
  const [original] = useState(profiles);
  const queue = original.length ? original : profiles;
  const [result, setResult] = useState<{ id: string; data?: FullProfile; missing?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const current = result?.id === id ? result : undefined;
  const details = current?.data;
  const profile = summary ?? details;
  function retry() {
    setResult(undefined);
    setAttempt((n) => n + 1);
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retries failed details.
  useEffect(() => {
    const controller = new AbortController();
    fetchProfileById(id, engine, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data?.id !== id || !data.fullName) throw Error('Profile mismatch');
        setResult({ id, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ id, missing: error instanceof ProfileNotFound });
      });
    return () => controller.abort();
  }, [id, engine, attempt]);
  const title = current?.missing ? 'Candidate Not Found' : (profile?.fullName ?? 'Candidate profile');
  useEffect(() => {
    document.title = title + ' \u00b7 Talent Explorer';
  }, [title]);
  const index = queue.findIndex((item) => item.id === id);
  const previous = queue[index - 1],
    next = index < 0 ? undefined : queue[index + 1];
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !profile ||
        current?.missing ||
        e.repeat ||
        e.isComposing ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.closest('input,textarea,select')))
      )
        return;
      if (e.key === 'ArrowLeft' && previous) onSelect(previous);
      else if (e.key === 'ArrowRight' && next) onSelect(next);
      else if (e.key.toLowerCase() === 's') selection.toggle(profile);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [profile, current?.missing, previous, next, onSelect, selection]);
  return (
    <Dialog drawer label={title} onClose={onClose}>
      <div className="profile-panel">
        <header>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close profile">
            <X size={20} />
          </button>
          <span>{demo ? 'Synthetic profile' : 'Candidate profile'}</span>
          {profile && !current?.missing && <CopyLink profile url={profilePath(id)} />}
          {profile && !current?.missing && <SaveButton selection={selection} profile={profile} />}
        </header>
        {current?.missing ? (
          <div className="empty" role="alert">
            <h2>Candidate Not Found</h2>
            <p>This link doesn't match a candidate in the current directory.</p>
            <button type="button" className="btn-primary" onClick={onClose}>
              Back to directory
            </button>
          </div>
        ) : profile ? (
          <ProfileBody
            key={id}
            profile={profile}
            details={details}
            allowContacts={!demo && allowContacts}
            error={!!current && !details}
            retry={retry}
          />
        ) : current ? (
          <div className="empty" role="alert">
            Couldn't load the full profile.
            <button type="button" className="btn-secondary" onClick={retry}>
              Retry details
            </button>
          </div>
        ) : (
          <p className="empty" role="status">
            Loading profile...
          </p>
        )}
        {index >= 0 && !current?.missing && profile && (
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
