import { FacetsResponse, FullProfile, IngestResponse, SearchResponse } from '../types';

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
    query.set('job_title', params.jobTitle.trim());
  }
  if (params.company?.trim()) query.set('company', params.company.trim());
  if (params.industry?.trim()) query.set('industry', params.industry.trim());
  if (params.country?.trim()) query.set('country', params.country.trim());

  if (params.minExperience !== undefined && params.minExperience > 0) {
    query.set('minExperience', String(params.minExperience));
    query.set('min_experience', String(params.minExperience));
  }
  if (params.maxExperience !== undefined && params.maxExperience < 30) {
    query.set('maxExperience', String(params.maxExperience));
    query.set('max_experience', String(params.maxExperience));
  }
  if (params.salaryMin !== undefined && params.salaryMin > 0) {
    query.set('salaryMin', String(params.salaryMin));
    query.set('salary_min', String(params.salaryMin));
  }
  if (params.salaryMax !== undefined) {
    query.set('salaryMax', String(params.salaryMax));
    query.set('salary_max', String(params.salaryMax));
  }

  if (engine) {
    query.set('engine', engine === 'elasticsearch' ? 'elasticsearch' : 'db');
  }

  return query.toString();
}

export async function searchProfiles(
  params: SearchParams,
  engine: 'elasticsearch' | 'database',
  signal?: AbortSignal
): Promise<SearchResponse> {
  const qs = buildQueryString(params, engine);
  const response = await fetch(`${API_BASE}/search?${qs}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'X-Search-Engine': engine === 'elasticsearch' ? 'elasticsearch' : 'db',
    },
    signal,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `Search request failed with status ${response.status}`);
  }

  return response.json();
}

export async function fetchFacets(
  params: SearchParams,
  engine: 'elasticsearch' | 'database',
  signal?: AbortSignal
): Promise<FacetsResponse> {
  const qs = buildQueryString(params, engine);
  const response = await fetch(`${API_BASE}/facets?${qs}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'X-Search-Engine': engine === 'elasticsearch' ? 'elasticsearch' : 'db',
    },
    signal,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `Facets request failed with status ${response.status}`);
  }

  return response.json();
}

export async function fetchProfileById(id: string, signal?: AbortSignal): Promise<FullProfile> {
  const response = await fetch(`${API_BASE}/profiles/${encodeURIComponent(id)}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `Failed to fetch profile with status ${response.status}`);
  }

  return response.json();
}

export async function fetchHealth(): Promise<any> {
  const response = await fetch(`${API_BASE}/health`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Health check failed');
  }

  return response.json();
}

export async function ingestDataset(
  file: File | Blob,
  format?: string,
  filename?: string,
  signal?: AbortSignal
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
    const message = errorData?.detail || errorData?.error?.message || `Ingest failed with status ${response.status}`;
    throw new Error(message);
  }

  return response.json();
}

