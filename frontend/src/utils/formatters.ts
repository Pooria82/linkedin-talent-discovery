import { LocationInfo } from '../types';

export function getInitials(name: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getAvatarColor(name: string): string {
  const gradients = [
    'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
    'linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)',
    'linear-gradient(135deg, #10b981 0%, #047857 100%)',
    'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
    'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
}

export function formatExperience(years?: number): string {
  if (years === undefined || years === null || isNaN(years)) return 'Not specified';
  if (years === 0) return '< 1 yr exp';
  if (years === 1) return '1 yr exp';
  return `${years.toFixed(1)} yrs exp`;
}

export function formatLocation(location?: LocationInfo | string): string {
  if (!location) return 'Remote / Unspecified';
  if (typeof location === 'string') return location;
  return location.formatted || location.country || 'Remote / Unspecified';
}

export function formatSalary(range?: string): string {
  if (!range) return 'Competitive';
  return range;
}
