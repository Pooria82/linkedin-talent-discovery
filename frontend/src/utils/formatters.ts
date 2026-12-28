import type { LocationInfo } from '../types';

export function getInitials(name: string): string {
  if (!name.trim()) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getAvatarColor(name: string): string {
  const gradients = ['#2353a7', '#6447a2', '#0c6681', '#086652', '#904414', '#993563'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
}

export function formatExperience(years?: number): string {
  if (years === undefined || years === null || Number.isNaN(years)) return 'Not specified';
  if (years === 0) return '< 1 yr exp';
  if (years === 1) return '1 yr exp';
  return `${years} yrs exp`;
}

export function formatLocation(location?: LocationInfo | string): string {
  if (!location) return 'Location not listed';
  if (typeof location === 'string') {
    const trimmed = location.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed === '[]' || trimmed === '{}') {
      return 'Location not listed';
    }
    return trimmed;
  }
  const formatted = location.formatted?.trim();
  if (formatted && !formatted.startsWith('{') && !formatted.startsWith('[')) {
    return formatted;
  }
  const country = location.country?.trim();
  if (country && !country.startsWith('{') && !country.startsWith('[')) {
    return country;
  }
  return 'Location not listed';
}

export function isValidSalary(range?: string | null): boolean {
  if (!range || typeof range !== 'string') return false;
  const trimmed = range.trim();
  if (
    !trimmed ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed === '[]' ||
    trimmed === '{}'
  ) {
    return false;
  }
  // Exclude dates (e.g. 2018-12-01, 2020-11)
  if (/^\d{4}-\d{2}/.test(trimmed)) return false;
  // Exclude company size representations
  if (/^(?:1-10|11-50|51-200|201-500|501-1000|1001-5000|5001-10000|10001\+)$/.test(trimmed)) return false;
  // Must match currency or comma-separated figures or 'k' notation
  return /\$|\d{2,3}(?:,\d{3})+|\bk\b|[<>]?\s*\$?\s*\d{2,3}/i.test(trimmed);
}

export function formatSalary(range?: string | null): string {
  if (!range || !isValidSalary(range)) return 'Not specified';
  const trimmed = range.trim();
  if (/^\d+-\d+$/.test(trimmed))
    return trimmed
      .split('-')
      .map((x) => '$' + Number(x).toLocaleString('en-US'))
      .join(' – ');
  if (!trimmed.startsWith('$') && !trimmed.startsWith('<') && !trimmed.startsWith('>')) {
    return `$${trimmed}`;
  }
  return trimmed;
}

export function getCleanSkills(skills?: string[] | null): string[] {
  if (!skills || !Array.isArray(skills)) return [];
  return skills.filter(
    (s) =>
      typeof s === 'string' &&
      s.trim() &&
      !s.trim().startsWith('{') &&
      !s.trim().startsWith('[') &&
      !s.trim().startsWith('+') &&
      !/^\d+$/.test(s.trim().replace(/[-\s]/g, '')) &&
      s.trim().length < 60,
  );
}

export function skillLabel(skill: string) {
  const names: Record<string, string> = {
    sql: 'SQL',
    ux: 'UX',
    javascript: 'JavaScript',
    pandas: 'pandas',
    typescript: 'TypeScript',
    fastapi: 'FastAPI',
    css: 'CSS',
  };
  return Object.keys(names).includes(skill) ? names[skill] : skill.charAt(0).toUpperCase() + skill.slice(1);
}
