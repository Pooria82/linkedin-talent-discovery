import type { ProfileSummary } from '../types';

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
 * Export array of profiles to formatted JSON file with metadata
 */
export function exportToJSON(profiles: ProfileSummary[], customName?: string) {
  if (!profiles || profiles.length === 0) return;
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = customName || `talent_page_${timestamp}.json`;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    totalExported: profiles.length,
    candidates: profiles.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      primaryJobTitle: p.primaryJobTitle || null,
      primaryCompanyName: p.primaryCompanyName || null,
      primaryCompanyIndustry: p.primaryCompanyIndustry || null,
      location: p.location || null,
      inferredYearsExperience: p.inferredYearsExperience ?? null,
      inferredSalaryRange: p.inferredSalaryRange || null,
      skills: p.skills || [],
    })),
  };
  const jsonString = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  downloadBlob(blob, filename);
}

/**
 * Clean and escape value for RFC 4180 CSV compliance
 */
export function escapeCSVValue(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${/^\s*[=+@-]|^[\t\r\n]/.test(str) ? "'" + str : str}"`;
}

/**
 * Export array of profiles to CSV file with UTF-8 BOM for Microsoft Excel compatibility
 */
export function exportToCSV(profiles: ProfileSummary[], customName?: string) {
  if (!profiles || profiles.length === 0) return;
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = customName || `talent_page_${timestamp}.csv`;

  const headers = [
    'Candidate ID',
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
    escapeCSVValue(
      p.inferredYearsExperience !== undefined && p.inferredYearsExperience !== null
        ? p.inferredYearsExperience
        : '',
    ),
    escapeCSVValue(p.inferredSalaryRange || ''),
    escapeCSVValue((p.skills || []).join('; ')),
  ]);

  // Prepend UTF-8 BOM (\uFEFF) so Excel and spreadsheet apps decode UTF-8 correctly
  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
}
