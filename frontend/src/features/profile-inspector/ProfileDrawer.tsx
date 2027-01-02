import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, MapPin, RotateCw, X } from 'lucide-react';
import { Dialog } from '../../components/ui/Dialog';
import { SkillPill } from '../../components/ui/SkillPill';
import { CopyLink } from '../../components/ui/Toast';
import {
  formatExperience,
  formatLocation,
  formatSalary,
  getCleanSkills,
  skillLabel,
} from '../../lib/helpers/formatters';
import type { Engine, FullProfile, ProfileSummary } from '../../lib/models';
import { useProfileQuery } from '../../lib/queries/profile.query';
import type { Selection } from '../../lib/states/shortlist.state';
import { profilePath } from '../../lib/validations/search.validation';
import { Portrait } from '../discovery/components/Portrait';
import { Position } from '../discovery/components/ProfileCard';
import { SaveButton } from '../shortlist/components/SaveButton';
import { ContactLinks } from './components/ContactLinks';
import { EducationList } from './components/EducationList';
import { ExperienceTimeline } from './components/ExperienceTimeline';
import './inspector.css';

interface ProfileDrawerProps {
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
            <MapPin size={14} aria-hidden="true" />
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
            <RotateCw size={15} aria-hidden="true" />
            Retry details
          </button>
        </div>
      ) : (
        !details && (
          <p role="status" className="row">
            <Loader2 className="spinner" size={16} aria-hidden="true" />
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
              <SkillPill key={s}>{skillLabel(s)}</SkillPill>
            ))}
          </div>
        </section>
      )}
      {details && <ExperienceTimeline data={details} />}
      {details && <EducationList data={details} />}
      {details && allowContacts && <ContactLinks data={details} />}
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
}: ProfileDrawerProps) {
  const [original] = useState(profiles);
  const queue = original.length ? original : profiles;
  const { current, details, retry } = useProfileQuery(id, engine);
  const profile = summary ?? details;

  const title = current?.missing ? 'Candidate Not Found' : (profile?.fullName ?? 'Candidate profile');
  useEffect(() => {
    document.title = title + ' \u00b7 Talent Explorer';
  }, [title]);

  const index = queue.findIndex((item) => item.id === id);
  const previous = queue[index - 1];
  const next = index < 0 ? undefined : queue[index + 1];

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
      ) {
        return;
      }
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
              <ChevronLeft size={16} aria-hidden="true" />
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
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </footer>
        )}
      </div>
    </Dialog>
  );
}
