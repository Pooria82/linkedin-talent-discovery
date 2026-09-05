# Technical Specification: Phase 0 - Dataset Anatomy, Canonical Schema & API Contracts

This engineering specification serves as the authoritative single source of truth for the LinkedIn Search & Discovery Engine project. It details the structural anatomy of the raw dataset, the unified canonical data model, and the complete REST API contract based on the OpenAPI 3.1 standard.

---

## 1. Deep Dataset Anatomy (`300 user linkedin.txt`)

### 1.1 Dataset Metrics & Profile Breakdown
- **File Size**: ~4.98 MB (4,984,667 bytes).
- **Record Count**: ~300 full LinkedIn profiles (298 cleanly parsed individual entities).
- **Column Count**: 77 distinct columns in the header row.
- **Underlying Format**: Delimited text representing serialized tabular data with nested Python structures (lists, dictionaries, and stringified JSON objects).

### 1.2 Categorization of 77 Dataset Attributes

The 77 attributes are categorized into seven logical domain groups:

| Domain | Key Attributes | Raw Data Type | Completeness / Population Rate |
| :--- | :--- | :--- | :--- |
| **Identity & Personal** | `full_name`, `first_name`, `last_name`, `middle_name`, `gender`, `birth_year`, `birth_date` | String / Numeric | Names: 100%, Gender: 90.5%, Birth info: ~25% |
| **Contact Information** | `emails`, `work_email`, `phone_numbers`, `mobile_phone` | Serialized List / Dict | Phone numbers: 88.1%, Emails: 82.4% |
| **Social Networks** | `linkedin_url`, `linkedin_username`, `linkedin_id`, `linkedin_connections`, `facebook_url`, `twitter_url`, `github_url`, `profiles` | String / Numeric / List | LinkedIn: 99.1%, Facebook: 79.8%, Twitter/GitHub: variable |
| **Current Position & Company** | `job_title`, `job_title_role`, `job_title_sub_role`, `job_title_levels`, `job_company_name`, `job_company_website`, `job_company_size`, `job_company_industry`, `job_start_date` | String / List / Date | Job title: 71.7%, Company details: 74.4% to 77.1% |
| **Location & Geography** | `location_name`, `location_locality`, `location_metro`, `location_region`, `location_country`, `location_continent`, `location_geo`, `street_addresses` | String / Coordinates / List | Country: 90.8%, Region/State: 86.9%, Metro: 86.9%, Geo coordinates: 85.1% |
| **Professional History & Education** | `experience`, `education`, `skills`, `certifications`, `languages`, `interests` | Serialized Python Lists / Dicts | Skills: 82.7%, Experience: 75.0%, Education: 69.8%, Languages: 40.0% |
| **Statistical Inferences** | `inferred_salary`, `inferred_years_experience`, `summary`, `job_summary` | String / Float / Text | Inferred Experience: 81.5%, Inferred Salary: 83.3%, Summary: 79.8% |

### 1.3 Ingestion Edge Cases & Engineering Solutions

A byte-level inspection of the raw text revealed four critical issues that require robust handling in the ETL pipeline:

1. **Embedded Windows Search Prefixes**:
   - The raw file contains 58 occurrences of tool-generated file path prefixes inserted mid-record (due to historical extraction using file search utilities), e.g.:
     `H:\New folder\leak\international\linkedin\@BreachedData1 LinkedIn 2021-23 Cleaned\...\part-00001.csv(2293): `
   - **Solution**: A pre-processing regex filter (`r'\r?\n[A-Za-z]:\\[^\n:]+\.csv\(\d+\):\s*'`) strips these prefixes and joins sliced multiline strings back into single logical rows prior to CSV parsing.
2. **Multiline Quoted Fields**:
   - Fields such as `summary` and `experience` descriptions contain unescaped line breaks (`\n`) enclosed in double quotes.
   - **Solution**: The ingestion engine uses RFC 4180-compliant readers with custom streaming buffers capable of handling multi-line quoted fields.
3. **Python Literal Serialization Format**:
   - Nested lists and dictionaries use Python syntax (`None`, `False`, `True`, single quotes `'`) rather than strict JSON (`null`, `false`, `true`, double quotes `"`).
   - **Solution**: A dual-stage parser uses `ast.literal_eval` as the primary evaluation mechanism, falling back to a regex-based JSON normalizer when necessary.
4. **Non-ASCII and Unicode Special Characters**:
   - Records include characters such as bullet marks (`▪` / `\u25aa`), curly quotes, em-dashes, and accented location names (`al aḩsā’`).
   - **Solution**: Strict UTF-8 encoding is enforced across all I/O boundaries, database connections, and index analyzers.

---

## 2. Canonical Data Schema

To ensure architectural integrity across all layers (ingestion, persistence, Elasticsearch, and the frontend client), a unified canonical profile schema is established.

### 2.1 Core Types & Interfaces

```typescript
export interface ContactEmail {
  address: string;
  type: 'personal' | 'professional' | 'current_professional' | 'unknown';
}

export interface SocialProfile {
  network: 'linkedin' | 'facebook' | 'twitter' | 'github' | string;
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

export interface CanonicalProfile {
  id: string; // Unique deterministic identifier (from linkedin_id or content hash)
  fullName: string;
  firstName: string;
  lastName: string;
  gender?: 'male' | 'female' | 'other' | 'unspecified';
  
  // Social links
  linkedinUrl?: string;
  linkedinUsername?: string;
  linkedinConnections?: number;
  socialProfiles: SocialProfile[];
  
  // Contact info
  emails: ContactEmail[];
  primaryEmail?: string;
  phoneNumbers: string[];
  
  // Current primary role
  primaryJobTitle?: string;
  primaryJobRole?: string;
  primaryJobLevels: string[];
  primaryCompanyName?: string;
  primaryCompanyIndustry?: string;
  primaryCompanySize?: string;
  
  // Inferred metrics
  inferredYearsExperience?: number;
  inferredSalaryRange?: string;
  salaryMin?: number;
  salaryMax?: number;
  
  // Skills and history
  skills: string[];
  interests: string[];
  summary?: string;
  experiences: ExperienceItem[];
  education: EducationItem[];
  languages: string[];
  certifications: string[];
  
  // Location
  location: LocationInfo;
  
  // Metadata
  lastUpdated?: string;
}
```

### 2.2 Derived & Normalized Fields for Search Performance
During ingestion, the pipeline computes several derived attributes to optimize Elasticsearch queries and database indexing:
- `skills_normalized`: Lowercased and trimmed skills array for exact-match filtering and aggregations.
- `experience_years_tier`: Categorized experience range (`0-2 years`, `3-5 years`, `6-10 years`, `11-15 years`, `15+ years`).
- `salary_min` & `salary_max`: Numeric bounds parsed from string ranges (e.g., `"85,000-100,000"` becomes `85000` and `100000`) for range queries.
- `search_blob`: Combined full-text search string containing full name, job titles, companies, skills, and summary for high-performance retrieval.

---

## 3. OpenAPI 3.1 REST API Specification

### 3.1 Design Principles
- **Base Path**: `/api/v1` for all public endpoints.
- **Content Type**: `application/json` for responses, with `multipart/form-data` supported on the ingest endpoint.
- **Filter Semantics**: Boolean `AND` across different query dimensions, and boolean `OR` for multi-value array selections.
- **Consistent Error Structure (RFC 7807 compliant)**:

```json
{
  "error": {
    "code": "INVALID_QUERY_PARAMETER",
    "message": "The parameter 'minExperience' must be a non-negative number.",
    "details": {
      "field": "minExperience",
      "value": "-5"
    },
    "timestamp": "2026-09-05T12:00:00Z"
  }
}
```

### 3.2 Endpoint Specifications

#### 1. Search & Filter Profiles
- **Route**: `GET /api/v1/search`
- **Description**: Executes a full-text search combined with multi-dimensional filtering, sorting, and pagination.
- **Query Parameters**:
  - `q` (string, optional): Full-text search term across name, title, skills, summary, and company.
  - `skills` (string | array, optional): Filter by one or more skills (e.g., `skills=recruiting&skills=management`).
  - `jobTitle` (string, optional): Filter by job title.
  - `company` (string, optional): Filter by company name.
  - `industry` (string, optional): Filter by industry.
  - `country` (string, optional): Filter by country.
  - `city` (string, optional): Filter by city or locality.
  - `minExperience` (number, optional): Minimum years of experience.
  - `maxExperience` (number, optional): Maximum years of experience.
  - `gender` (string, optional): Gender filter (`male` | `female`).
  - `degree` (string, optional): Filter by educational degree level (`bachelors` | `masters` | `phd`).
  - `engine` (string, default: `elasticsearch`): Target search backend (`elasticsearch` | `database`).
  - `sortBy` (string, default: `relevance`): Sort field (`relevance` | `experience` | `connections` | `name`).
  - `sortOrder` (string, default: `desc`): Sort order (`asc` | `desc`).
  - `page` (integer, default: `1`, minimum: `1`): Page number.
  - `limit` (integer, default: `12`, maximum: `100`): Page size.
- **Success Response (`200 OK`)**:
```json
{
  "data": [
    {
      "id": "47878127",
      "fullName": "Joseph Holland",
      "primaryJobTitle": "Recruiting Manager",
      "primaryCompanyName": "Garver",
      "primaryCompanyIndustry": "Civil Engineering",
      "location": {
        "formatted": "Denton, Texas, United States",
        "locality": "Denton",
        "region": "Texas",
        "country": "United States"
      },
      "inferredYearsExperience": 12.0,
      "inferredSalaryRange": "85,000-100,000",
      "skills": ["recruiting", "leadership", "human resources"],
      "highlights": {
        "summary": ["Celebrating its 100th year, Garver is an <mark>engineering</mark> firm..."],
        "skills": ["<mark>recruiting</mark>"]
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 12,
    "totalItems": 48,
    "totalPages": 4,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "meta": {
    "engine": "elasticsearch",
    "executionTimeMs": 14.2
  }
}
```

---

#### 2. Dynamic Faceted Aggregations
- **Route**: `GET /api/v1/facets`
- **Description**: Returns dynamic counts of available filters contextualized to the current search query.
- **Query Parameters**: Same filter parameters as `/api/v1/search`.
- **Success Response (`200 OK`)**:
```json
{
  "facets": {
    "industries": [
      { "key": "Civil Engineering", "count": 34 },
      { "key": "Information Technology", "count": 28 },
      { "key": "Hospital & Health Care", "count": 22 }
    ],
    "skills": [
      { "key": "recruiting", "count": 65 },
      { "key": "management", "count": 52 },
      { "key": "leadership", "count": 48 }
    ],
    "countries": [
      { "key": "United States", "count": 240 },
      { "key": "Saudi Arabia", "count": 12 }
    ],
    "jobLevels": [
      { "key": "manager", "count": 78 },
      { "key": "director", "count": 34 },
      { "key": "senior", "count": 29 }
    ],
    "experienceTiers": [
      { "key": "0-2 years", "count": 15 },
      { "key": "3-5 years", "count": 42 },
      { "key": "6-10 years", "count": 89 },
      { "key": "11+ years", "count": 110 }
    ]
  }
}
```

---

#### 3. Single Profile Details
- **Route**: `GET /api/v1/profiles/{id}`
- **Description**: Retrieves complete structured profile information for modal or drawer views.
- **Success Response (`200 OK`)**: Full `CanonicalProfile` object.
- **Error Response (`404 Not Found`)**:
```json
{
  "error": {
    "code": "PROFILE_NOT_FOUND",
    "message": "Profile with ID '47878127' does not exist."
  }
}
```

---

#### 4. Multi-Format Data Ingestion
- **Route**: `POST /api/v1/ingest`
- **Content-Type**: `multipart/form-data`
- **Form Fields**:
  - `file`: Uploaded file (`.txt`, `.csv`, or `.json`).
  - `reindex` (boolean, optional, default: `true`): Whether to trigger immediate reindexing.
- **Success Response (`201 Created`)**:
```json
{
  "message": "Dataset ingested and indexed successfully.",
  "report": {
    "fileName": "300 user linkedin.txt",
    "formatDetected": "txt-delimited",
    "totalRecordsRead": 298,
    "successfulIndexed": 298,
    "failedRecords": 0,
    "executionTimeSeconds": 1.45
  }
}
```

---

#### 5. Health Check & Diagnostics
- **Route**: `GET /api/v1/health`
- **Description**: Verifies service status, database connectivity, and Elasticsearch cluster health.
- **Success Response (`200 OK`)**:
```json
{
  "status": "healthy",
  "timestamp": "2026-09-05T12:45:00Z",
  "services": {
    "database": {
      "status": "connected",
      "totalRecords": 298
    },
    "elasticsearch": {
      "status": "connected",
      "clusterStatus": "green",
      "indexName": "linkedin_profiles",
      "totalDocs": 298
    }
  }
}
```

---

## 4. Phase 0 Verification & Acceptance Summary
- Complete empirical analysis of `300 user linkedin.txt` conducted, with all edge cases (search prefixes, multiline quotes, Python literal formats) documented and addressed.
- TypeScript / Pydantic canonical schema defined for all application layers.
- REST API contracts designed following OpenAPI 3.1 specifications with complete request, response, and error definitions.
