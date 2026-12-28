import type { FullProfile, IngestResponse, SearchResponse } from '../types';

const API_BASE = '/api/v1';

export interface SearchParams {
  q?: string;
  page?: number;
  limit?: number;
  skills?: string[];
  jobTitle?: string;
  company?: string;
  industry?: string;
  country?: string;
  minExperience?: number;
  maxExperience?: number;
  salaryMin?: number;
  salaryMax?: number;
  sortBy?: 'relevance' | 'experience_desc' | 'experience_asc' | 'salary_desc' | 'name_asc';
}

function buildQueryString(params: SearchParams, engine?: 'elasticsearch' | 'database'): string {
  const query = new URLSearchParams();

  if (params.q?.trim()) query.set('q', params.q.trim());
  if (params.page && params.page > 1) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.sortBy && params.sortBy !== 'relevance') {
    if (params.sortBy.includes('_')) {
      const [field, order] = params.sortBy.split('_');
      query.set('sortBy', field);
      query.set('sortOrder', order);
    } else {
      query.set('sortBy', params.sortBy);
    }
  }

  if (params.skills && params.skills.length > 0) {
    query.set('skills', params.skills.join(','));
  }
  if (params.jobTitle?.trim()) {
    query.set('jobTitle', params.jobTitle.trim());
  }
  if (params.company?.trim()) query.set('company', params.company.trim());
  if (params.industry?.trim()) query.set('industry', params.industry.trim());
  if (params.country?.trim()) query.set('country', params.country.trim());

  if (params.minExperience !== undefined && params.minExperience > 0) {
    query.set('minExperience', String(params.minExperience));
  }
  if (params.maxExperience !== undefined && params.maxExperience < 30) {
    query.set('maxExperience', String(params.maxExperience));
  }
  if (params.salaryMin !== undefined && params.salaryMin > 0) {
    query.set('salaryMin', String(params.salaryMin));
  }
  if (params.salaryMax !== undefined) {
    query.set('salaryMax', String(params.salaryMax));
  }

  if (engine) {
    query.set('engine', engine === 'elasticsearch' ? 'elasticsearch' : 'db');
  }

  return query.toString();
}

export type Engine = 'elasticsearch' | 'database';
export interface Suggestion {
  text: string;
  category: string;
}
interface Health {
  services: { demo?: boolean; ingest?: boolean; elasticsearch?: { status: string } };
}

export class ProfileNotFound extends Error {}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(10000);
  const response = await fetch(API_BASE + path, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    if (response.status === 404 && path.startsWith('/profiles/')) throw new ProfileNotFound();
    if (response.status === 429) throw new Error('Too many searches. Wait a moment, then try again.');
    if (response.status === 422)
      throw new Error('Use letters or numbers and up to 24 search terms. Check the filter ranges.');
    throw new Error('The service is unavailable. Check your connection and try again.');
  }
  return response.json();
}

export const searchProfiles = (params: SearchParams, engine: Engine, signal: AbortSignal) =>
  get<SearchResponse>('/search?' + buildQueryString(params, engine), signal);

export const autocomplete = (prefix: string, engine: Engine, signal: AbortSignal) =>
  get<Suggestion[]>('/search/autocomplete?' + new URLSearchParams({ prefix, engine, limit: '7' }), signal);

export const fetchProfileById = (id: string, engine: Engine, signal: AbortSignal) =>
  get<FullProfile>('/profiles/' + encodeURIComponent(id) + '?engine=' + engine, signal);

export const fetchHealth = (signal: AbortSignal) => get<Health>('/health', signal);

export async function ingestDataset(
  file: File | Blob,
  format?: string,
  filename?: string,
  signal?: AbortSignal,
): Promise<IngestResponse> {
  const formData = new FormData();
  const effectiveFilename = filename || (file instanceof File ? file.name : 'uploaded_dataset');
  formData.append('file', file, effectiveFilename);
  if (format && format !== 'auto') {
    formData.append('format', format);
  }

  const response = await fetch(`${API_BASE}/ingest`, {
    method: 'POST',
    body: formData,
    signal,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message =
      errorData?.detail || errorData?.error?.message || `Ingest failed with status ${response.status}`;
    throw new Error(message);
  }

  return response.json();
}
