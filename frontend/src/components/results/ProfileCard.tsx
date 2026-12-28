import { memo, useState } from 'react';
import { MapPin, BriefcaseBusiness, Banknote, ChevronRight } from 'lucide-react';
import type { ProfileSummary } from '../../types';
import {
  formatExperience,
  formatLocation,
  formatSalary,
  getCleanSkills,
  skillLabel,
} from '../../utils/formatters';
import { HighlightText } from '../common/HighlightText';
import { SaveButton, type Selection } from './SaveButton';
import { Portrait } from './Portrait';
import './results.css';

export interface ResultProps {
  searchQuery: string;
  onSelect: (p: ProfileSummary) => void;
  selection: Selection;
  required: string[];
  onSkill: (skill: string) => void;
}

export function Skills({
  skills,
  searchQuery,
  required,
  onSkill,
  limit = 6,
}: Pick<ResultProps, 'searchQuery' | 'required' | 'onSkill'> & { skills: string[]; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  const priority = (skill: string) =>
    required.includes(skill) ? 2 : searchQuery && skill.includes(searchQuery.toLowerCase()) ? 1 : 0;
  const items = [...new Set(getCleanSkills(skills))].sort((a, b) => priority(b) - priority(a));
  if (!items.length) return null;
  return (
    <div className="skill-set">
      {(expanded ? items : items.slice(0, limit)).map((s) => {
        const selected = required.includes(s);
        const label = skillLabel(s);
        return (
          <button
            key={s}
            type="button"
            className="skill"
            onClick={() => onSkill(s)}
            aria-pressed={selected}
            title={selected ? 'Remove skill filter' : 'Filter by this skill'}
            aria-label={(selected ? 'Remove filter for ' : 'Filter by ') + label}
          >
            <HighlightText text={label} highlight={searchQuery} />
          </button>
        );
      })}
      {items.length > limit && (
        <button
          type="button"
          className="skill expand"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show less' : '+' + (items.length - limit) + ' more'}
        </button>
      )}
    </div>
  );
}

export function Position({ profile, query }: { profile: ProfileSummary; query: string }) {
  const role = profile.primaryJobTitle;
  const company = profile.primaryCompanyName;
  return (
    <div className="position">
      <strong>
        <HighlightText text={role && !role.match(/^[{[]/) ? role : 'Role not specified'} highlight={query} />
      </strong>
      {company && !company.match(/^[{[]/) && (
        <>
          {' '}
          at <HighlightText text={company} highlight={query} />
        </>
      )}
    </div>
  );
}

export const ProfileCard = memo(function ProfileCard({
  profile: p,
  searchQuery,
  onSelect,
  selection,
  required,
  onSkill,
}: ResultProps & { profile: ProfileSummary }) {
  const salary = formatSalary(p.inferredSalaryRange);
  return (
    <article className="candidate">
      <Portrait profile={p} />
      <div className="identity">
        <h3>
          <button
            className="name"
            type="button"
            aria-label={'View profile ' + p.fullName}
            onClick={() => onSelect(p)}
          >
            <HighlightText text={p.fullName} highlight={searchQuery} />
          </button>
        </h3>
        <Position profile={p} query={searchQuery} />
      </div>
      <div className="facts">
        <span>
          <MapPin size={15} />
          <HighlightText text={formatLocation(p.location)} highlight={searchQuery} />
        </span>
        <span>
          <BriefcaseBusiness size={15} />
          {p.inferredYearsExperience == null
            ? 'Experience not listed'
            : formatExperience(p.inferredYearsExperience)}
        </span>
        {salary !== 'Not specified' && (
          <span title="Estimated salary">
            <Banknote size={16} />
            <span className="sr-only">Estimated salary </span>
            {salary}
          </span>
        )}
        {p.primaryCompanyIndustry && <span className="industry">{p.primaryCompanyIndustry}</span>}
      </div>
      {p.highlights?.summary?.[0] && (
        <p className="excerpt">
          <HighlightText text={p.highlights.summary[0]} highlight={searchQuery} />
        </p>
      )}
      <Skills skills={p.skills} required={required} searchQuery={searchQuery} onSkill={onSkill} />
      <div className="candidate-actions">
        <SaveButton profile={p} selection={selection} />
        <ChevronRight aria-hidden="true" size={18} />
      </div>
    </article>
  );
});
