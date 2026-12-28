import { useState, useRef } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, FileSpreadsheet, FileJson, X } from 'lucide-react';
import type { ProfileSummary } from '../../types';
import { exportToCSV, exportToJSON } from '../../utils/export';
import {
  formatLocation,
  formatExperience,
  formatSalary,
  getCleanSkills,
  skillLabel,
} from '../../utils/formatters';
import { useToast } from '../common/Toast';
import { Dialog } from '../common/Dialog';
import type { Selection } from './SaveButton';
import { Portrait } from './Portrait';
import { Position } from './ProfileCard';
import './review.css';

const groupSize = 3;
export function sharedSkills(profiles: ProfileSummary[]) {
  if (profiles.length < 2) return [];
  const others = profiles.slice(1).map((profile) => new Set(getCleanSkills(profile.skills)));
  return [...new Set(getCleanSkills(profiles[0].skills))].filter((skill) =>
    others.every((skills) => skills.has(skill)),
  );
}

export function Shortlist({
  selection: { saved, toggle },
  onClose,
  onSelect,
}: {
  selection: Selection;
  onClose: () => void;
  onSelect: (p: ProfileSummary) => void;
}) {
  const notify = useToast();
  const [group, setGroup] = useState(0);
  const close = useRef<HTMLButtonElement>(null);
  const groups = Math.ceil(saved.length / groupSize);
  const current = Math.max(0, Math.min(group, groups - 1));
  const start = current * groupSize;
  const items = saved.slice(start, start + groupSize);
  const common = sharedSkills(items);
  return (
    <Dialog label="Shortlist" onClose={onClose}>
      <div className="shortlist">
        <header>
          <Bookmark size={20} />
          <h2>Shortlist ({saved.length})</h2>
          <button
            type="button"
            className="btn-ghost"
            onClick={onClose}
            ref={close}
            aria-label="Close shortlist"
          >
            <X size={20} />
          </button>
        </header>
        {!items.length ? (
          <div className="blank-list">
            <Bookmark size={34} />
            <h3>No saved profiles yet</h3>
            <p>Use the bookmark on a candidate to compare experience, salary and skills here.</p>
            <button type="button" className="btn-primary" onClick={onClose}>
              Browse candidates
            </button>
          </div>
        ) : (
          <>
            <div className="compare-bar">
              <span aria-live="polite">
                {groups > 1
                  ? 'Showing ' + (start + 1) + '–' + (start + items.length) + ' of ' + saved.length
                  : 'Saved until you refresh or close the tab.'}
              </span>
              {groups > 1 && (
                <div className="row">
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-label="Previous group"
                    disabled={current === 0}
                    onClick={() => setGroup(current - 1)}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-label="Next group"
                    disabled={current === groups - 1}
                    onClick={() => setGroup(current + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              )}
            </div>
            <div className="comparison-body" key={current}>
              <div className="comparisons">
                {items.map((p) => (
                  <article key={p.id} aria-label={p.fullName}>
                    <div className="comparison-head">
                      <Portrait profile={p} />
                      <h3>
                        <button type="button" onClick={() => onSelect(p)}>
                          {p.fullName}
                        </button>
                      </h3>
                      <button
                        type="button"
                        className="btn-ghost"
                        aria-label={'Remove ' + p.fullName}
                        title="Remove from shortlist"
                        onClick={() => {
                          close.current?.focus();
                          toggle(p);
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <Position profile={p} query="" />
                    <dl>
                      <dt>Location</dt>
                      <dd>{formatLocation(p.location)}</dd>
                    </dl>
                    <dl>
                      <dt>Experience</dt>
                      <dd>{formatExperience(p.inferredYearsExperience)}</dd>
                    </dl>
                    <dl>
                      <dt>Estimated salary</dt>
                      <dd>{formatSalary(p.inferredSalaryRange)}</dd>
                    </dl>
                    <div>
                      <h4>Skills</h4>
                      <div className="skill-set">
                        {getCleanSkills(p.skills).length
                          ? [...new Set(getCleanSkills(p.skills))].map((s) => (
                              <span className={common.includes(s) ? 'skill shared' : 'skill'} key={s}>
                                {skillLabel(s)}
                              </span>
                            ))
                          : 'No skills listed'}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {!!common.length && (
                <p className="shared-note">
                  <strong>Skills in common</strong> {common.map(skillLabel).join(', ')}
                </p>
              )}
            </div>
            <footer>
              <span>Export all {saved.length}</span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  exportToCSV(saved, 'shortlist.csv');
                  notify({ message: 'CSV download started' });
                }}
              >
                <FileSpreadsheet size={16} />
                Export CSV
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  exportToJSON(saved, 'shortlist.json');
                  notify({ message: 'JSON download started' });
                }}
              >
                <FileJson size={16} />
                Export JSON
              </button>
            </footer>
          </>
        )}
      </div>
    </Dialog>
  );
}
