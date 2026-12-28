export interface ContactEmail {
  address: string;
  type: 'personal' | 'professional' | 'current_professional' | 'unknown';
}

export interface SocialProfile {
  network: string;
  id?: string;
  url?: string;
  username?: string;
}

export interface ExperienceItem {
  companyName: string;
  companyId?: string;
  companyWebsite?: string;
  companySize?: string;
  companyIndustry?: string;
  title: string;
  role?: string;
  subRole?: string;
  levels: string[];
  startDate?: string;
  endDate?: string;
  isPrimary: boolean;
  location?: string;
  summary?: string;
}

export interface EducationItem {
  schoolName: string;
  degrees: string[];
  majors: string[];
  minors: string[];
  startDate?: string;
  endDate?: string;
  gpa?: string;
  summary?: string;
}

export interface LocationInfo {
  formatted: string;
  locality?: string;
  metro?: string;
  region?: string;
  country?: string;
  continent?: string;
  coordinates?: {
    lat: number;
    lon: number;
  };
}

export interface ProfileSummary {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  primaryJobTitle?: string;
  primaryJobRole?: string;
  primaryCompanyName?: string;
  primaryCompanyIndustry?: string;
  location: LocationInfo;
  inferredYearsExperience?: number;
  inferredSalaryRange?: string;
  linkedinConnections?: number;
  skills: string[];
  highlights?: Record<string, string[]>;
}

export interface FullProfile extends ProfileSummary {
  linkedinUrl?: string;
  linkedinUsername?: string;
  socialProfiles: SocialProfile[];
  emails: ContactEmail[];
  primaryEmail?: string;
  phoneNumbers: string[];
  summary?: string;
  experiences: ExperienceItem[];
  education: EducationItem[];
  languages: string[];
  certifications: string[];
  interests: string[];
  lastUpdated?: string;
}

export interface FacetBucket {
  key: string;
  count: number;
}

export interface FacetsResponse {
  facets: {
    industries: FacetBucket[];
    skills: FacetBucket[];
    countries: FacetBucket[];
    jobLevels?: FacetBucket[];
    experienceTiers?: FacetBucket[];
    companies?: FacetBucket[];
    jobTitles?: FacetBucket[];
  };
}

export interface PaginationInfo {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface SearchResponse {
  data: ProfileSummary[];
  facets?: FacetsResponse['facets'];
  pagination: PaginationInfo;
  meta: {
    engine: 'elasticsearch' | 'database';
    executionTimeMs: number;
    fallbackUsed?: boolean;
    synthetic?: boolean;
  };
}

export interface IngestEngineStats {
  success: number;
  failed: number;
}

export interface IngestDualStats {
  sqlite: IngestEngineStats;
  elasticsearch: IngestEngineStats;
}

export interface IngestResponse {
  status: string;
  filename: string;
  detectedFormat: 'json' | 'csv' | 'txt' | 'jsonl' | string;
  recordsParsed: number;
  recordsSanitized: number;
  indexed: IngestDualStats;
  durationMs: number;
  message: string;
}

export type ViewMode = 'list' | 'grid' | 'table';
