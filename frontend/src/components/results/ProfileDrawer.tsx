import { Dialog } from '../common/Dialog';
import type { Engine } from '../../api/client';
import { SaveButton, type Selection } from './Shortlist';
import type React from 'react';
import { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Linkedin,
  Github,
  Twitter,
  Globe,
  Briefcase,
  GraduationCap,
  Award,
  Languages,
  MapPin,
  Building2,
  Loader2,
} from 'lucide-react';
import type { FullProfile, ProfileSummary } from '../../types';
import { fetchProfileById } from '../../api/client';
import {
  formatExperience,
  formatLocation,
  formatSalary,
  isValidSalary,
  getCleanSkills,
  getAvatarColor,
  getInitials,
} from '../../utils/formatters';

interface ProfileDrawerProps {
  profile: ProfileSummary;
  engine: Engine;
  selection: Selection;
  onClose: () => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({ profile, engine, selection, onClose }) => {
  const [fullProfile, setFullProfile] = useState<FullProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  // Fetch complete profile details when drawer opens
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt explicitly retries a failed request.
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadProfile = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchProfileById(profile.id, engine, controller.signal);
        if (isMounted) {
          setFullProfile(data);
        }
      } catch (err) {
        if (isMounted && !controller.signal.aborted) {
          setError(
            err instanceof Error && err.name === 'Error' ? err.message : 'Could not load candidate details.',
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [profile.id, engine, attempt]);

  const activeData: FullProfile = fullProfile || (profile as FullProfile);
  const avatarBg = getAvatarColor(profile.fullName);
  const initials = getInitials(profile.fullName);

  return (
    <Dialog drawer label={profile.fullName} onClose={onClose}>
      {/* Drawer Container */}
      <div
        className="glass-panel"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '680px',
          height: '100%',
          background: 'var(--bg-secondary)',
          borderLeft: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 101,
          borderRadius: 0,
        }}
      >
        {/* Drawer Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            padding: 'clamp(1rem, 3vw, 1.5rem)',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-card)',
          }}
        >
          <div style={{ display: 'flex', gap: '.7rem', alignItems: 'center' }}>
            <div
              className="avatar"
              style={{
                width: '56px',
                height: '56px',
                borderRadius: 'var(--radius-full)',
                background: avatarBg,
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
              }}
            >
              {initials}
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {profile.fullName}
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: 500 }}>
                {profile.primaryJobTitle &&
                !profile.primaryJobTitle.startsWith('[') &&
                !profile.primaryJobTitle.startsWith('{') &&
                profile.primaryJobTitle !== '[]'
                  ? profile.primaryJobTitle
                  : 'Candidate'}
              </p>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  marginTop: '0.25rem',
                }}
              >
                <MapPin size={13} style={{ color: 'var(--text-muted)' }} />
                <span>{formatLocation(profile.location)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-ghost"
            style={{ padding: '0.4rem', borderRadius: 'var(--radius-full)' }}
            aria-label="Close profile"
          >
            <X size={20} />
          </button>
        </div>

        {/* Drawer Scrollable Content */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 'clamp(1rem, 3vw, 1.5rem)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem',
          }}
        >
          {isLoading && !fullProfile && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
              <Loader2
                size={32}
                style={{ color: 'var(--accent-primary)', animation: 'spin 1s linear infinite' }}
              />
            </div>
          )}

          <SaveButton profile={profile} selection={selection} />
          {error && (
            <div
              style={{
                padding: '0.75rem 1rem',
                background: 'rgba(220, 38, 38, 0.1)',
                color: 'var(--danger)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <span role="alert">{error}</span>{' '}
              <button type="button" className="btn-secondary" onClick={() => setAttempt((a) => a + 1)}>
                Retry details
              </button>
            </div>
          )}

          {/* Quick Metrics Bar */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '0.75rem',
              padding: '1rem',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                Experience
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--badge-amber-text)' }}>
                {formatExperience(profile.inferredYearsExperience)}
              </span>
            </div>

            <div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                Est. Salary
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--badge-emerald-text)' }}>
                {isValidSalary(profile.inferredSalaryRange)
                  ? formatSalary(profile.inferredSalaryRange)
                  : 'Not specified'}
              </span>
            </div>

            <div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                Primary Company
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {profile.primaryCompanyName &&
                !profile.primaryCompanyName.startsWith('[') &&
                !profile.primaryCompanyName.startsWith('{') &&
                profile.primaryCompanyName !== '[]'
                  ? profile.primaryCompanyName
                  : 'Unspecified'}
              </span>
            </div>
          </div>

          {activeData.primaryEmail || activeData.linkedinUrl || activeData.socialProfiles?.length ? (
            <div>
              <h3
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  marginBottom: '0.65rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <Mail size={16} style={{ color: 'var(--accent-primary)' }} />
                <span>Contact & Social Profiles</span>
              </h3>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {/* Primary Email */}
                {activeData.primaryEmail && (
                  <a
                    href={`mailto:${activeData.primaryEmail}`}
                    className="btn-secondary"
                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem', textDecoration: 'none' }}
                  >
                    <Mail size={14} />
                    <span>{activeData.primaryEmail}</span>
                  </a>
                )}

                {/* LinkedIn URL */}
                {activeData.linkedinUrl && /^https?:\/\//i.test(activeData.linkedinUrl) && (
                  <a
                    href={activeData.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary"
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.4rem 0.75rem',
                      textDecoration: 'none',
                      color: '#0a66c2',
                    }}
                  >
                    <Linkedin size={14} />
                    <span>LinkedIn Profile</span>
                  </a>
                )}

                {/* Other Socials */}
                {(activeData.socialProfiles || [])
                  .filter((s) => s.network?.toLowerCase() !== 'linkedin' && /^https?:\/\//i.test(s.url || ''))
                  .map((s) => {
                    const isGithub = s.network?.toLowerCase().includes('github');
                    const isTwitter =
                      s.network?.toLowerCase().includes('twitter') || s.network?.toLowerCase().includes('x');
                    const icon = isGithub ? (
                      <Github size={14} />
                    ) : isTwitter ? (
                      <Twitter size={14} />
                    ) : (
                      <Globe size={14} />
                    );

                    return (
                      <a
                        key={s.url}
                        href={s.url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary"
                        style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem', textDecoration: 'none' }}
                      >
                        {icon}
                        <span>{s.network || s.username || 'Link'}</span>
                      </a>
                    );
                  })}
              </div>
            </div>
          ) : null}
          {/* Candidate Summary */}
          {activeData.summary && (
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                Executive Summary
              </h3>
              <p
                style={{
                  fontSize: '0.85rem',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-tertiary)',
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-sm)',
                  whiteSpace: 'pre-line',
                }}
              >
                {activeData.summary}
              </p>
            </div>
          )}

          {/* Experience Timeline */}
          {activeData.experiences && activeData.experiences.length > 0 && (
            <div>
              <h3
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  marginBottom: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <Briefcase size={16} style={{ color: 'var(--badge-amber-text)' }} />
                <span>Work Experience Timeline</span>
              </h3>

              <div
                style={{
                  position: 'relative',
                  paddingLeft: '1.5rem',
                  borderLeft: '2px solid var(--border-subtle)',
                }}
              >
                {activeData.experiences.map((exp) => (
                  <div
                    key={[exp.title, exp.companyName, exp.startDate, exp.endDate].join('/')}
                    style={{
                      position: 'relative',
                      marginBottom: '1.25rem',
                    }}
                  >
                    {/* Timeline Node Bullet */}
                    <div
                      style={{
                        position: 'absolute',
                        left: '-1.95rem',
                        top: '4px',
                        width: '12px',
                        height: '12px',
                        borderRadius: '9999px',
                        background: exp.isPrimary ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                        border: '2px solid var(--accent-primary)',
                      }}
                    />

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                      }}
                    >
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {exp.title}
                      </h4>
                      {(exp.startDate || exp.endDate) && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {exp.startDate || ''} - {exp.endDate || 'Present'}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.8rem',
                        color: 'var(--text-secondary)',
                        marginTop: '0.2rem',
                      }}
                    >
                      <Building2 size={13} style={{ color: 'var(--text-muted)' }} />
                      <strong style={{ color: 'var(--text-secondary)' }}>{exp.companyName}</strong>
                      {exp.location && <span>• {exp.location}</span>}
                    </div>

                    {exp.summary && (
                      <p
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-secondary)',
                          marginTop: '0.4rem',
                          lineHeight: 1.5,
                        }}
                      >
                        {exp.summary}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Education */}
          {activeData.education && activeData.education.length > 0 && (
            <div>
              <h3
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  marginBottom: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <GraduationCap size={16} style={{ color: 'var(--badge-purple-text)' }} />
                <span>Education</span>
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {activeData.education.map((edu) => (
                  <div
                    key={[edu.schoolName, edu.startDate, edu.endDate].join('/')}
                    style={{
                      padding: '0.75rem 1rem',
                      background: 'var(--bg-tertiary)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
                    >
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {edu.schoolName}
                      </h4>
                      {(edu.startDate || edu.endDate) && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {edu.startDate || ''} - {edu.endDate || ''}
                        </span>
                      )}
                    </div>

                    {edu.degrees && edu.degrees.length > 0 && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                        {edu.degrees.join(', ')} {edu.majors?.length ? `in ${edu.majors.join(', ')}` : ''}
                      </p>
                    )}

                    {edu.gpa && (
                      <span
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--badge-emerald-text)',
                          marginTop: '0.2rem',
                          display: 'inline-block',
                        }}
                      >
                        GPA: {edu.gpa}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Skills List */}
          {getCleanSkills(activeData.skills).length > 0 && (
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.65rem' }}>
                Skills & Technologies ({getCleanSkills(activeData.skills).length})
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {getCleanSkills(activeData.skills).map((skill) => (
                  <span
                    key={skill}
                    className="badge badge-blue"
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Languages & Certifications */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            {activeData.languages && activeData.languages.length > 0 && (
              <div>
                <h4
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    marginBottom: '0.4rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Languages size={14} style={{ color: 'var(--badge-cyan-text)' }} />
                  <span>Languages</span>
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                  {activeData.languages.map((lang) => (
                    <span key={lang} className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {activeData.certifications && activeData.certifications.length > 0 && (
              <div>
                <h4
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    marginBottom: '0.4rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <Award size={14} style={{ color: 'var(--badge-amber-text)' }} />
                  <span>Certifications</span>
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                  {activeData.certifications.map((cert) => (
                    <span key={cert} className="badge badge-amber" style={{ fontSize: '0.7rem' }}>
                      {cert}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
};
