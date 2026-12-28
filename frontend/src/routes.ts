import type { SearchParams } from './api/client';
import type { ViewMode } from './types';

export type Criteria = Omit<SearchParams, 'q'> & {
  page: number;
  limit: number;
  sortBy: NonNullable<SearchParams['sortBy']>;
};
export interface Workspace {
  path: string;
  q: string;
  filters: Criteria;
  view: ViewMode;
}

export const defaults: Criteria = { page: 1, limit: 20, sortBy: 'relevance' };
export const discoveryPaths = ['/', '/explore', '/explore/results'];
export const profilePath = (id: string) => '/profiles/' + encodeURIComponent(id);

function decode(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function profileId(path: string) {
  const match = /^\/profiles?\/([^/]+)$/.exec(path);
  if (!match) return;
  const id = decode(match[1]);
  if (/^[\w.:-]{1,128}$/.test(id) && !id.includes('..')) return id;
}

export function parseWorkspace(url: URL): Workspace {
  const params = url.searchParams;
  function clean(key: string, max: number) {
    const value = params.get(key)?.trim();
    if (value && value.length <= max && !/[<>\p{Cc}\uFFFD]/u.test(value)) return value;
  }
  function integer(key: string, min: number, max: number) {
    const n = params.get(key);
    if (n && /^\d+$/.test(n) && Number(n) >= min && Number(n) <= max) return Number(n);
  }
  const raw = clean('q', 250);
  const q = raw && (raw === '*' || /[\p{L}\p{N}]/u.test(raw)) && raw.split(/\s+/).length <= 24 ? raw : '';
  const sort = params.get('sortBy');
  const view = params.get('view');
  const filters: Criteria = {
    ...defaults,
    page: integer('page', 1, 10000) ?? 1,
    limit: integer('limit', 1, 100) ?? 20,
    sortBy:
      sort === 'experience_desc' || sort === 'experience_asc' || sort === 'salary_desc' || sort === 'name_asc'
        ? sort
        : 'relevance',
    jobTitle: clean('jobTitle', 150),
    company: clean('company', 150),
    industry: clean('industry', 150),
    country: clean('country', 100),
    minExperience: integer('minExperience', 1, 30),
    maxExperience: integer('maxExperience', 0, 29),
    salaryMin: integer('salaryMin', 1, 1e9),
    salaryMax: integer('salaryMax', 0, 1e9),
  };
  const skills = clean('skills', 500)
    ?.split(',')
    .map((s) => s.trim().toLowerCase());
  if (skills?.length && skills.length <= 20 && skills.every(Boolean)) filters.skills = [...new Set(skills)];
  if ((filters.minExperience ?? 0) > (filters.maxExperience ?? 30))
    filters.minExperience = filters.maxExperience = undefined;
  if ((filters.salaryMin ?? 0) > (filters.salaryMax ?? 1e9))
    filters.salaryMin = filters.salaryMax = undefined;
  return {
    path: url.pathname.replace(/\/+$/, '') || '/',
    q,
    filters,
    view: view === 'table' || view === 'grid' ? view : 'list',
  };
}

// Strict allowlist: never serialize the saved list, API credentials or unrelated URL parameters.
export function workspaceURL({ path, q, filters: f, view }: Workspace) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (f.skills?.length) params.set('skills', f.skills.join(','));
  for (const key of [
    'jobTitle',
    'company',
    'industry',
    'country',
    'minExperience',
    'maxExperience',
    'salaryMin',
    'salaryMax',
    'sortBy',
    'page',
    'limit',
  ] as const) {
    const value = f[key];
    if (value !== undefined && value !== defaults[key]) params.set(key, String(value));
  }
  if (view !== 'list') params.set('view', view);
  // Never pass a network-path reference to history.
  return path.replace(/^\/+/, '/') + (params.toString() ? '?' + params.toString() : '');
}
export const attemptedPath = (path: string) => decode(path);
