import { Bookmark, X } from 'lucide-react';
import type { ProfileSummary } from '../../types';
import { exportToCSV, exportToJSON } from '../../utils/export';
import { formatExperience, formatLocation, formatSalary, skillLabel } from '../../utils/formatters';
import { Dialog } from '../common/Dialog';

export interface Selection {
  saved: ProfileSummary[];
  toggle: (profile: ProfileSummary) => void;
}

export function SaveButton({ profile, selection }: { profile: ProfileSummary; selection: Selection }) {
  const saved = selection.saved.some((p) => p.id === profile.id);
  return (
    <button
      type="button"
      className="btn-ghost save"
      aria-label={(saved ? 'Saved ' : 'Save ') + profile.fullName}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation();
        selection.toggle(profile);
      }}
    >
      <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}

export function Shortlist({
  selection,
  onClose,
  onSelect,
}: {
  selection: Selection;
  onClose: () => void;
  onSelect: (p: ProfileSummary) => void;
}) {
  const { saved, toggle } = selection;
  return (
    <Dialog label="Shortlist" onClose={onClose}>
      <section>
        <div className="row">
          <h2>Shortlist ({saved.length})</h2>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close shortlist">
            <X size={20} />
          </button>
        </div>
        <p>These profiles stay here until you refresh or close the tab.</p>
        {saved.length === 0 ? (
          <p>Choose Save on a candidate to compare them here.</p>
        ) : (
          <>
            <div className="comparisons">
              {saved.map((profile) => (
                <article key={profile.id}>
                  <button type="button" className="profile-link" onClick={() => onSelect(profile)}>
                    {profile.fullName}
                  </button>
                  <strong>{profile.primaryJobTitle}</strong>
                  <p>{profile.primaryCompanyName}</p>
                  <p>{formatLocation(profile.location)}</p>
                  <p>{formatExperience(profile.inferredYearsExperience)}</p>
                  <p>{formatSalary(profile.inferredSalaryRange)}</p>
                  <p>{profile.skills.map(skillLabel).join(', ') || 'No skills listed'}</p>
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-label={'Remove ' + profile.fullName}
                    onClick={() => toggle(profile)}
                  >
                    Remove
                  </button>
                </article>
              ))}
            </div>
            <div className="row">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportToCSV(saved, 'shortlist.csv')}
              >
                Export CSV
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => exportToJSON(saved, 'shortlist.json')}
              >
                Export JSON
              </button>
            </div>
          </>
        )}
      </section>
    </Dialog>
  );
}
