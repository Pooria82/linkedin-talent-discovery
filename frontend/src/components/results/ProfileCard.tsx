import React from 'react';
import { MapPin, Building2, Briefcase, DollarSign, ArrowRight } from 'lucide-react';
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

interface ProfileCardProps {
  profile: ProfileSummary;
  searchQuery?: string;
  onSelect: (profile: ProfileSummary) => void;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  profile,
  searchQuery,
  onSelect,
}) => {
  const avatarBg = getAvatarColor(profile.fullName);
  const initials = getInitials(profile.fullName);
  const highlights = profile.highlights || {};

  // Extract highlights if present from search response
  const nameHighlight = highlights['full_name']?.[0] || highlights['fullName']?.[0];
  const titleHighlight = highlights['primary_job_title']?.[0] || highlights['primaryJobTitle']?.[0];
  const summaryHighlight = highlights['summary']?.[0];

  // Defensive sanitization of title and company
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

  const cleanSkills = getCleanSkills(profile.skills);
  const displayedSkills = cleanSkills.slice(0, 4);
  const remainingSkillsCount = Math.max(0, cleanSkills.length - 4);

  return (
    <div
      className="glass-card"
      onClick={() => onSelect(profile)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '1.25rem',
        cursor: 'pointer',
        height: '100%',
      }}
    >
      {/* Top Header: Avatar & Key Details */}
      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', marginBottom: '0.75rem' }}>
          {/* Avatar Initials */}
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: 'var(--radius-full)',
              background: avatarBg,
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
          >
            {initials}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Candidate Name */}
            <h3
              style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                lineHeight: 1.3,
                marginBottom: '0.2rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <HighlightText
                text={nameHighlight || profile.fullName}
                highlight={searchQuery}
              />
            </h3>

            {/* Primary Job Title */}
            <p
              style={{
                fontSize: '0.85rem',
                fontWeight: 500,
                color: 'var(--accent-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <HighlightText
                text={titleHighlight || cleanTitle}
                highlight={searchQuery}
              />
            </p>
          </div>
        </div>

        {/* Company & Location Metadata */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            marginBottom: '0.85rem',
          }}
        >
          {cleanCompany && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Building2 size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {cleanCompany}
                {profile.primaryCompanyIndustry &&
                  !profile.primaryCompanyIndustry.startsWith('[') &&
                  !profile.primaryCompanyIndustry.startsWith('{') &&
                  ` • ${profile.primaryCompanyIndustry}`}
              </span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MapPin size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {formatLocation(profile.location)}
            </span>
          </div>
        </div>

        {/* Highlighted snippet if matched in summary */}
        {summaryHighlight && (
          <div
            style={{
              padding: '0.45rem 0.65rem',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.75rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.4,
              marginBottom: '0.85rem',
              borderLeft: '2px solid var(--accent-primary)',
            }}
          >
            <HighlightText text={summaryHighlight} highlight={searchQuery} />
          </div>
        )}

        {/* Metric Badges: Experience & Salary */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
          {profile.inferredYearsExperience !== undefined && (
            <span className="badge badge-amber">
              <Briefcase size={11} />
              <span>{formatExperience(profile.inferredYearsExperience)}</span>
            </span>
          )}

          {profile.inferredSalaryRange && isValidSalary(profile.inferredSalaryRange) && (
            <span className="badge badge-emerald">
              <DollarSign size={11} />
              <span>{formatSalary(profile.inferredSalaryRange)}</span>
            </span>
          )}
        </div>

        {/* Skills Chips */}
        {displayedSkills.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.85rem' }}>
            {displayedSkills.map((skill, index) => (
              <span
                key={`${skill}-${index}`}
                className="badge badge-blue table-skill-pill"
                style={{
                  fontSize: '0.72rem',
                  padding: '0.18rem 0.5rem',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid rgba(59, 130, 246, 0.25)',
                }}
                title={skill}
              >
                <HighlightText text={skill} highlight={searchQuery} />
              </span>
            ))}
            {remainingSkillsCount > 0 && (
              <span
                className="badge badge-purple table-skill-pill"
                style={{
                  fontSize: '0.72rem',
                  padding: '0.18rem 0.5rem',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
                title={`Additional skills:\n${cleanSkills.slice(4).join(', ')}`}
              >
                +{remainingSkillsCount} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Action */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          paddingTop: '0.65rem',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.8rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}
        >
          View Profile <ArrowRight size={14} />
        </span>
      </div>
    </div>
  );
};
