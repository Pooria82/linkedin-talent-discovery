"""
SQLite relational schema and FTS5 full-text search index definitions.

Includes normalized relational tables, B-tree indexes for fast attribute filtering,
and FTS5 virtual tables with unicode61 tokenizer for full-text queries.

Documentation references:
- SQLite FTS5 Extension: https://www.sqlite.org/fts5.html
- SQLite Indexes: https://www.sqlite.org/queryplanner.html
- SQLite JSON Support: https://www.sqlite.org/json1.html
"""

SQLITE_PRAGMAS = """
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA temp_store = MEMORY;
PRAGMA cache_size = -64000;
PRAGMA mmap_size = 268435456;
"""

SQLITE_INIT_SCHEMA = """
-- Core canonical profiles table
CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    first_name TEXT,
    last_name TEXT,
    primary_job_title TEXT,
    primary_company_name TEXT,
    primary_company_industry TEXT,
    country TEXT,
    region TEXT,
    locality TEXT,
    formatted_location TEXT,
    lat REAL,
    lon REAL,
    inferred_years_experience REAL,
    inferred_salary_range TEXT,
    salary_min REAL,
    salary_max REAL,
    experience_tier TEXT,
    gender TEXT,
    job_levels_json TEXT,
    skills_json TEXT,
    profile_json TEXT NOT NULL
);

-- Indexes for fast filtering and range queries
CREATE INDEX IF NOT EXISTS idx_profiles_industry ON profiles(primary_company_industry);
CREATE INDEX IF NOT EXISTS idx_profiles_country ON profiles(country);
CREATE INDEX IF NOT EXISTS idx_profiles_locality ON profiles(locality);
CREATE INDEX IF NOT EXISTS idx_profiles_job_title ON profiles(primary_job_title);
CREATE INDEX IF NOT EXISTS idx_profiles_company ON profiles(primary_company_name);
CREATE INDEX IF NOT EXISTS idx_profiles_experience_years ON profiles(inferred_years_experience);
CREATE INDEX IF NOT EXISTS idx_profiles_salary_min ON profiles(salary_min);
CREATE INDEX IF NOT EXISTS idx_profiles_salary_max ON profiles(salary_max);
CREATE INDEX IF NOT EXISTS idx_profiles_tier ON profiles(experience_tier);
CREATE INDEX IF NOT EXISTS idx_profiles_gender ON profiles(gender);
CREATE INDEX IF NOT EXISTS idx_profiles_name ON profiles(full_name COLLATE NOCASE);

-- Relational experiences table
CREATE TABLE IF NOT EXISTS experiences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT,
    company_name TEXT,
    start_date TEXT,
    end_date TEXT,
    is_primary INTEGER DEFAULT 0,
    summary TEXT
);

CREATE INDEX IF NOT EXISTS idx_experiences_profile_id ON experiences(profile_id);
CREATE INDEX IF NOT EXISTS idx_experiences_title ON experiences(title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_experiences_company ON experiences(company_name COLLATE NOCASE);

-- Relational education table
CREATE TABLE IF NOT EXISTS education (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    school_name TEXT,
    degrees_json TEXT,
    majors_json TEXT,
    summary TEXT
);

CREATE INDEX IF NOT EXISTS idx_education_profile_id ON education(profile_id);
CREATE INDEX IF NOT EXISTS idx_education_school ON education(school_name COLLATE NOCASE);

-- Virtual FTS5 table for full-text search and BM25 ranking
CREATE VIRTUAL TABLE IF NOT EXISTS profiles_fts USING fts5(
    id UNINDEXED,
    full_name,
    primary_job_title,
    primary_company_name,
    skills,
    summary,
    experiences_text,
    education_text,
    search_blob,
    tokenize = 'unicode61 remove_diacritics 2'
);
"""
