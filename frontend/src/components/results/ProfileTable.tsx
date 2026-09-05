import React from 'react';
import { ArrowRight, Briefcase } from 'lucide-react';
import { ProfileSummary } from '../../types';
import { HighlightText } from '../common/HighlightText';
import {
  formatExperience,
  formatLocation,
  formatSalary,
  isValidSalary,
  getCleanSkills,
  getAvatarColor,
  getInitials,
} from '../../utils/formatters';

interface ProfileTableProps {
  profiles: ProfileSummary[];
  searchQuery?: string;
  onSelect: (profile: ProfileSummary) => void;
}

export const ProfileTable: React.FC<ProfileTableProps> = ({
  profiles,
  searchQuery,
  onSelect,
}) => {
  return (
    <div
      className="glass-panel"
      style={{
        overflowX: 'auto',
        borderRadius: 'var(--radius-md)',
        marginBottom: '1.5rem',
      }}
    >
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left',
          fontSize: '0.875rem',
        }}
      >
        <thead>
          <tr
            style={{
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--bg-card)',
              color: 'var(--text-muted)',
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            <th style={{ padding: '0.75rem 1rem' }}>Candidate</th>
            <th style={{ padding: '0.75rem 1rem' }}>Title</th>
            <th style={{ padding: '0.75rem 1rem' }}>Company</th>
            <th style={{ padding: '0.75rem 1rem' }}>Location</th>
            <th style={{ padding: '0.75rem 1rem' }}>Experience</th>
            <th style={{ padding: '0.75rem 1rem' }}>Key Skills</th>
            <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((profile) => {
            const avatarBg = getAvatarColor(profile.fullName);
            const initials = getInitials(profile.fullName);
            const cleanSkills = getCleanSkills(profile.skills);
            const displayedSkills = cleanSkills.slice(0, 3);

            const cleanTitle =
              profile.primaryJobTitle &&
              !profile.primaryJobTitle.startsWith('[') &&
              !profile.primaryJobTitle.startsWith('{') &&
              profile.primaryJobTitle !== '[]'
                ? profile.primaryJobTitle
                : 'Professional';

            const cleanCompany =
              profile.primaryCompanyName &&
              !profile.primaryCompanyName.startsWith('[') &&
              !profile.primaryCompanyName.startsWith('{') &&
              profile.primaryCompanyName !== '[]'
                ? profile.primaryCompanyName
                : null;

            return (
              <tr
                key={profile.id}
                onClick={() => onSelect(profile)}
                className="table-row-hover"
                style={{
                  borderBottom: '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                  transition: 'background var(--transition-fast)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-card-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                {/* Candidate Name & Avatar */}
                <td style={{ padding: '0.75rem 1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: 'var(--radius-full)',
                        background: avatarBg,
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initials}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        <HighlightText text={profile.fullName} highlight={searchQuery} />
                      </div>
                      {profile.inferredSalaryRange && isValidSalary(profile.inferredSalaryRange) && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--badge-emerald-text)' }}>
                          {formatSalary(profile.inferredSalaryRange)}
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                {/* Job Title */}
                <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>
                  <HighlightText
                    text={cleanTitle}
                    highlight={searchQuery}
                  />
                </td>

                {/* Company */}
                <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>
                  {cleanCompany ? (
                    <div>
                      <span>{cleanCompany}</span>
                      {profile.primaryCompanyIndustry &&
                        !profile.primaryCompanyIndustry.startsWith('[') &&
                        !profile.primaryCompanyIndustry.startsWith('{') && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {profile.primaryCompanyIndustry}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>-</span>
                  )}
                </td>

                {/* Location */}
                <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                  {formatLocation(profile.location)}
                </td>

                {/* Experience */}
                <td style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}>
                  {profile.inferredYearsExperience !== undefined ? (
                    <span className="badge badge-amber">
                      <Briefcase size={11} />
                      <span>{formatExperience(profile.inferredYearsExperience)}</span>
                    </span>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>-</span>
                  )}
                </td>

                {/* Skills */}
                <td style={{ padding: '0.75rem 1rem' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                    {displayedSkills.map((s, idx) => (
                      <span
                        key={`${s}-${idx}`}
                        className="badge badge-blue"
                        style={{ fontSize: '0.7rem', padding: '0.1rem 0.35rem' }}
                      >
                        <HighlightText text={s} highlight={searchQuery} />
                      </span>
                    ))}
                  </div>
                </td>

                {/* Action */}
                <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '0.25rem 0.5rem', color: 'var(--accent-primary)' }}
                    title="View candidate details"
                  >
                    <ArrowRight size={16} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
