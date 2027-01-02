import { formatExperience, formatLocation, formatSalary } from '../../../lib/helpers/formatters';
import type { ProfileSummary } from '../../../lib/models';
import { SaveButton } from '../../shortlist/components/SaveButton';
import { HighlightText } from './HighlightText';
import { Portrait } from './Portrait';
import { type ResultProps, Skills } from './ProfileCard';

export function ProfileTable({
  profiles,
  onSelect,
  selection,
  required,
  onSkill,
  searchQuery,
}: ResultProps & { profiles: ProfileSummary[] }) {
  return (
    <div className="table-frame">
      <table className="directory" aria-label="Candidates">
        <thead>
          <tr>
            {['Candidate', 'Company', 'Experience', 'Skills', 'Save'].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {profiles.map((p) => (
            <tr key={p.id}>
              <td>
                <div className="who">
                  <Portrait profile={p} />
                  <div>
                    <button
                      type="button"
                      className="name"
                      aria-label={'View profile ' + p.fullName}
                      onClick={() => onSelect(p)}
                    >
                      <HighlightText text={p.fullName} highlight={searchQuery} />
                    </button>
                    <small>
                      <HighlightText
                        text={p.primaryJobTitle || 'Role not specified'}
                        highlight={searchQuery}
                      />
                    </small>
                    <small>{formatLocation(p.location)}</small>
                  </div>
                </div>
              </td>
              <td>
                <HighlightText text={p.primaryCompanyName || 'Company not listed'} highlight={searchQuery} />
                <small>{p.primaryCompanyIndustry}</small>
              </td>
              <td className="mono">
                {formatExperience(p.inferredYearsExperience)}
                <small>{formatSalary(p.inferredSalaryRange)}</small>
              </td>
              <td>
                <Skills
                  skills={p.skills}
                  searchQuery={searchQuery}
                  required={required}
                  onSkill={onSkill}
                  limit={3}
                />
              </td>
              <td>
                <SaveButton profile={p} selection={selection} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
