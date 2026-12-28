import { SaveButton, type Selection } from './Shortlist';
import type React from 'react';
import { useState } from 'react';
import { ArrowRight, Briefcase, ChevronDown, ChevronUp } from 'lucide-react';
import type { ProfileSummary } from '../../types';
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
  selection: Selection;
  onSelect: (profile: ProfileSummary) => void;
}

export const ProfileTable: React.FC<ProfileTableProps> = ({ profiles, searchQuery, onSelect, selection }) => {
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});

  const toggleSkillExpansion = (profileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedSkills((prev) => ({
      ...prev,
      [profileId]: !prev[profileId],
    }));
  };
  return (
    <div
      className="glass-panel table-wrap"
      style={{
        overflow: 'auto',
        maxHeight: 'max(320px,70dvh)',
        borderRadius: 'var(--radius-md)',
        marginBottom: '1.5rem',
      }}
    >
      <table
        aria-label="Candidates"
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
              background: 'var(--bg-card)',
              color: 'var(--text-muted)',
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              position: 'sticky',
              top: 0,
              zIndex: 10,
              boxShadow: '0 1px 0 var(--border-subtle)',
            }}
          >
            <th
              style={{
                padding: '0.85rem 1rem',
                minWidth: '260px',
                left: 0,
                zIndex: 20,
                backgroundColor: 'var(--bg-card)',
                boxShadow: '1px 0 0 var(--border-subtle), 0 1px 0 var(--border-subtle)',
              }}
            >
              Candidate
            </th>
            <th style={{ padding: '0.85rem 1rem', minWidth: '180px' }}>Title</th>
            <th style={{ padding: '0.85rem 1rem', minWidth: '160px' }}>Company</th>
            <th style={{ padding: '0.85rem 1rem', minWidth: '160px', maxWidth: '200px' }}>Location</th>
            <th style={{ padding: '0.85rem 1rem', minWidth: '120px' }}>Experience</th>
            <th style={{ padding: '0.85rem 1rem', minWidth: '320px', width: '32%' }}>Key Skills</th>
            <th
              style={{
                padding: '0.85rem 1rem',
                minWidth: '70px',
                textAlign: 'right',
                right: 0,
                zIndex: 20,
                backgroundColor: 'var(--bg-card)',
                boxShadow: '-1px 0 0 var(--border-subtle), 0 1px 0 var(--border-subtle)',
              }}
            >
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((profile) => {
            const avatarBg = getAvatarColor(profile.fullName);
            const initials = getInitials(profile.fullName);
            const cleanSkills = getCleanSkills(profile.skills);
            const isExpanded = !!expandedSkills[profile.id];
            const displayedSkills = isExpanded ? cleanSkills : cleanSkills.slice(0, 4);
            const remainingCount = cleanSkills.length - 4;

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
                onClick={(e) => {
                  e.currentTarget
                    .querySelector<HTMLButtonElement>('button.view')
                    ?.focus({ preventScroll: true });
                  onSelect(profile);
                }}
                className="table-row-hover"
                style={{
                  borderBottom: '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                  transition: 'background var(--transition-fast)',
                }}
              >
                {/* Candidate Name & Avatar */}
                <td
                  style={{
                    padding: '0.85rem 1rem',
                    left: 0,
                    zIndex: 5,
                    backgroundColor: 'var(--bg-card)',
                    boxShadow: '1px 0 0 var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: 'var(--radius-full)',
                        background: avatarBg,
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        boxShadow: '0 2px 5px rgba(0, 0, 0, 0.2)',
                      }}
                    >
                      {initials}
                    </div>
                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                      <div
                        style={{
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        <HighlightText text={profile.fullName} highlight={searchQuery} />
                      </div>
                      {profile.inferredSalaryRange && isValidSalary(profile.inferredSalaryRange) && (
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--badge-emerald-text)',
                            fontWeight: 600,
                            marginTop: '2px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {formatSalary(profile.inferredSalaryRange)}
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                {/* Job Title */}
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>
                  <div
                    title={cleanTitle}
                    style={{
                      fontWeight: 500,
                      maxWidth: '180px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    <HighlightText text={cleanTitle} highlight={searchQuery} />
                  </div>
                </td>

                {/* Company */}
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>
                  {cleanCompany ? (
                    <div style={{ maxWidth: '160px' }}>
                      <div
                        style={{
                          fontWeight: 500,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={cleanCompany}
                      >
                        {cleanCompany}
                      </div>
                      {profile.primaryCompanyIndustry &&
                        !profile.primaryCompanyIndustry.startsWith('[') &&
                        !profile.primaryCompanyIndustry.startsWith('{') && (
                          <div
                            style={{
                              fontSize: '0.72rem',
                              color: 'var(--text-muted)',
                              marginTop: '2px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                            title={profile.primaryCompanyIndustry}
                          >
                            {profile.primaryCompanyIndustry}
                          </div>
                        )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>-</span>
                  )}
                </td>

                {/* Location */}
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', maxWidth: '200px' }}>
                  <div
                    title={formatLocation(profile.location)}
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {formatLocation(profile.location)}
                  </div>
                </td>

                {/* Experience */}
                <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                  {profile.inferredYearsExperience !== undefined ? (
                    <span
                      className="badge badge-amber"
                      style={{ padding: '0.25rem 0.6rem', fontWeight: 600 }}
                    >
                      <Briefcase size={12} />
                      <span>{formatExperience(profile.inferredYearsExperience)}</span>
                    </span>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>-</span>
                  )}
                </td>

                {/* Key Skills */}
                <td style={{ padding: '0.85rem 1rem' }}>
                  {cleanSkills.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
                      {displayedSkills.map((s) => (
                        <span
                          key={s}
                          className="badge badge-blue table-skill-pill"
                          style={{
                            fontSize: '0.75rem',
                            padding: '0.22rem 0.6rem',
                            borderRadius: 'var(--radius-full)',
                            whiteSpace: 'nowrap',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                          }}
                          title={s}
                        >
                          <HighlightText text={s} highlight={searchQuery} />
                        </span>
                      ))}

                      {cleanSkills.length > 4 && (
                        <button
                          type="button"
                          onClick={(e) => toggleSkillExpansion(profile.id, e)}
                          className="badge table-skill-pill"
                          style={{
                            fontSize: '0.72rem',
                            padding: '0.22rem 0.6rem',
                            borderRadius: 'var(--radius-full)',
                            background: isExpanded ? 'var(--bg-tertiary)' : 'var(--badge-purple-bg)',
                            color: isExpanded ? 'var(--text-secondary)' : 'var(--badge-purple-text)',
                            border: isExpanded
                              ? '1px solid var(--border-subtle)'
                              : '1px solid rgba(139, 92, 246, 0.35)',
                            cursor: 'pointer',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                          title={
                            isExpanded
                              ? 'Click to show fewer skills'
                              : `Click to view all ${cleanSkills.length} skills`
                          }
                        >
                          {isExpanded ? (
                            <>
                              <span>Show less</span>
                              <ChevronUp size={12} />
                            </>
                          ) : (
                            <>
                              <span>+{remainingCount} more</span>
                              <ChevronDown size={12} />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Not specified</span>
                  )}
                </td>

                {/* Action */}
                <td
                  style={{
                    padding: '0.85rem 1rem',
                    textAlign: 'right',
                    right: 0,
                    zIndex: 5,
                    backgroundColor: 'var(--bg-card)',
                    boxShadow: '-1px 0 0 var(--border-subtle)',
                  }}
                >
                  <SaveButton profile={profile} selection={selection} />
                  <button
                    type="button"
                    className="btn-ghost view"
                    style={{
                      padding: '0.35rem 0.6rem',
                      color: 'var(--accent-primary)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                    aria-label={'View profile ' + profile.fullName}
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
