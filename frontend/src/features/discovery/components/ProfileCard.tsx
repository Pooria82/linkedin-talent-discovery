import { memo, useState } from 'react';
import { SkillPill } from '../../../components/ui/SkillPill';
import {
  formatCompactExperience,
  formatCompactSalary,
  formatExperience,
  formatIndustry,
  formatLocation,
  formatSalary,
  getCleanSkills,
  skillLabel,
} from '../../../lib/helpers/formatters';
import type { ProfileSummary } from '../../../lib/models';
import type { Selection } from '../../../lib/states/shortlist.state';
import { SaveButton } from '../../shortlist/components/SaveButton';
import { HighlightText } from './HighlightText';
import { Portrait } from './Portrait';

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
  limit = 4,
}: Pick<ResultProps, 'searchQuery' | 'required' | 'onSkill'> & { skills: string[]; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  const priority = (skill: string) =>
    required.includes(skill) ? 2 : searchQuery && skill.includes(searchQuery.toLowerCase()) ? 1 : 0;
  const items = [...new Set(getCleanSkills(skills))].sort((a, b) => priority(b) - priority(a));
  if (!items.length) return null;
  return (
    <div className="skill-set">
      {(expanded ? items : items.slice(0, limit)).map((s, idx) => {
        const selected = required.includes(s);
        const label = skillLabel(s);
        const isSoftMatch = !selected && idx < 2;
        return (
          <SkillPill
            key={s}
            tone={selected ? 'matched' : isSoftMatch ? 'soft' : 'default'}
            pressed={selected}
            onClick={(e) => {
              e.stopPropagation();
              onSkill(s);
            }}
            title={selected ? 'Remove skill filter' : 'Filter by this skill'}
            ariaLabel={(selected ? 'Remove filter for ' : 'Filter by ') + label}
          >
            <HighlightText text={label} highlight={searchQuery} />
          </SkillPill>
        );
      })}
      {items.length > limit && (
        <button
          type="button"
          className="skill expand"
          aria-expanded={expanded}
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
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
  const hasRole = role && !/^[{[]/.test(role) && role.toLowerCase() !== 'unknown';
  const hasCompany = company && !/^[{[]/.test(company) && company.toLowerCase() !== 'unknown organization';
  return (
    <div className="position">
      <strong>
        <HighlightText text={hasRole ? role : 'Role not specified'} highlight={query} />
      </strong>
      {hasCompany && (
        <>
          {', '}
          <HighlightText text={company} highlight={query} />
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
  cadActive = false,
  onFocusSpecimen,
}: ResultProps & {
  profile: ProfileSummary;
  cadActive?: boolean;
  onFocusSpecimen?: (p: ProfileSummary) => void;
}) {
  const salaryCompact = formatCompactSalary(p.inferredSalaryRange);
  const salaryFull = formatSalary(p.inferredSalaryRange);
  const industry = formatIndustry(p.primaryCompanyIndustry);
  const expCompact = formatCompactExperience(p.inferredYearsExperience);
  const expFull =
    p.inferredYearsExperience == null ? 'Experience not listed' : formatExperience(p.inferredYearsExperience);
  const location = formatLocation(p.location);

  return (
    <article
      className="candidate"
      data-profile-id={p.id}
      data-cad-active={cadActive ? 'true' : undefined}
      onMouseEnter={() => onFocusSpecimen?.(p)}
      onFocus={() => onFocusSpecimen?.(p)}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input, select')) return;
        onFocusSpecimen?.(p);
      }}
    >
      {cadActive && (
        <span className="cad-tab" aria-hidden="true">
          [selected]
        </span>
      )}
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
        {location !== 'Location not listed' && location !== 'Unknown Location' && (
          <div className="identity__loc">
            <HighlightText text={location} highlight={searchQuery} />
          </div>
        )}
      </div>

      <div className="facts">
        <span className="fact-exp" title={expFull}>
          <span className="sr-only">{expFull}</span>
          <span aria-hidden="true">{expCompact}</span>
        </span>
        {salaryCompact && (
          <span className="fact-sal" title={`Estimated salary ${salaryFull}`}>
            <span className="sr-only">Estimated salary {salaryFull}</span>
            <span aria-hidden="true">{salaryCompact}</span>
          </span>
        )}
        {industry && <span className="industry">{industry}</span>}
      </div>

      {p.highlights?.summary?.[0] && (
        <p className="excerpt">
          <HighlightText text={p.highlights.summary[0]} highlight={searchQuery} />
        </p>
      )}

      <Skills skills={p.skills} required={required} searchQuery={searchQuery} onSkill={onSkill} limit={4} />

      <div className="candidate-actions">
        <SaveButton profile={p} selection={selection} />
      </div>
    </article>
  );
});
