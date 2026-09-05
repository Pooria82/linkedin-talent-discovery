import { ProfileSummary } from '../types';

/**
 * Trigger browser file download from a Blob
 */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export array of profiles to formatted JSON file
 */
export function exportToJSON(profiles: ProfileSummary[], customName?: string) {
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = customName || `linkedin_talent_export_${timestamp}.json`;
  const jsonString = JSON.stringify(profiles, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  downloadBlob(blob, filename);
}

/**
 * Clean and escape value for RFC 4180 CSV compliance
 */
function escapeCSVValue(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Export array of profiles to CSV file
 */
export function exportToCSV(profiles: ProfileSummary[], customName?: string) {
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = customName || `linkedin_talent_export_${timestamp}.csv`;

  const headers = [
    'ID',
    'Full Name',
    'Primary Job Title',
    'Company',
    'Industry',
    'Location',
    'Years Experience',
    'Salary Range',
    'Skills',
  ];

  const rows = profiles.map((p) => [
    escapeCSVValue(p.id),
    escapeCSVValue(p.fullName),
    escapeCSVValue(p.primaryJobTitle || ''),
    escapeCSVValue(p.primaryCompanyName || ''),
    escapeCSVValue(p.primaryCompanyIndustry || ''),
    escapeCSVValue(p.location?.formatted || ''),
    escapeCSVValue(p.inferredYearsExperience !== undefined ? p.inferredYearsExperience : ''),
    escapeCSVValue(p.inferredSalaryRange || ''),
    escapeCSVValue((p.skills || []).join('; ')),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
}
