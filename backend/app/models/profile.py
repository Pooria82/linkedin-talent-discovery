from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ContactEmail(BaseModel):
    address: str
    type: str = "unknown"


class SocialProfile(BaseModel):
    network: str
    id: Optional[str] = None
    url: Optional[str] = None
    username: Optional[str] = None


class ExperienceItem(BaseModel):
    company_name: str = Field(..., alias="companyName")
    company_id: Optional[str] = Field(None, alias="companyId")
    company_website: Optional[str] = Field(None, alias="companyWebsite")
    company_size: Optional[str] = Field(None, alias="companySize")
    company_industry: Optional[str] = Field(None, alias="companyIndustry")
    title: str
    role: Optional[str] = None
    sub_role: Optional[str] = Field(None, alias="subRole")
    levels: List[str] = Field(default_factory=list)
    start_date: Optional[str] = Field(None, alias="startDate")
    end_date: Optional[str] = Field(None, alias="endDate")
    is_primary: bool = Field(False, alias="isPrimary")
    location: Optional[str] = None
    summary: Optional[str] = None

    class Config:
        populate_by_name = True


class EducationItem(BaseModel):
    school_name: str = Field(..., alias="schoolName")
    degrees: List[str] = Field(default_factory=list)
    majors: List[str] = Field(default_factory=list)
    minors: List[str] = Field(default_factory=list)
    start_date: Optional[str] = Field(None, alias="startDate")
    end_date: Optional[str] = Field(None, alias="endDate")
    gpa: Optional[str] = None
    summary: Optional[str] = None

    class Config:
        populate_by_name = True


class LocationCoordinates(BaseModel):
    lat: float
    lon: float


class LocationInfo(BaseModel):
    formatted: str
    locality: Optional[str] = None
    metro: Optional[str] = None
    region: Optional[str] = None
    country: Optional[str] = None
    continent: Optional[str] = None
    coordinates: Optional[LocationCoordinates] = None


class CanonicalProfile(BaseModel):
    id: str
    full_name: str = Field(..., alias="fullName")
    first_name: Optional[str] = Field(None, alias="firstName")
    last_name: Optional[str] = Field(None, alias="lastName")
    gender: Optional[str] = None

    # Social and profiles
    linkedin_url: Optional[str] = Field(None, alias="linkedinUrl")
    linkedin_username: Optional[str] = Field(None, alias="linkedinUsername")
    linkedin_connections: Optional[float] = Field(None, alias="linkedinConnections")
    social_profiles: List[SocialProfile] = Field(default_factory=list, alias="socialProfiles")

    # Contacts
    emails: List[ContactEmail] = Field(default_factory=list)
    primary_email: Optional[str] = Field(None, alias="primaryEmail")
    phone_numbers: List[str] = Field(default_factory=list, alias="phoneNumbers")

    # Current Role
    primary_job_title: Optional[str] = Field(None, alias="primaryJobTitle")
    primary_job_role: Optional[str] = Field(None, alias="primaryJobRole")
    primary_job_levels: List[str] = Field(default_factory=list, alias="primaryJobLevels")
    primary_company_name: Optional[str] = Field(None, alias="primaryCompanyName")
    primary_company_industry: Optional[str] = Field(None, alias="primaryCompanyIndustry")
    primary_company_size: Optional[str] = Field(None, alias="primaryCompanySize")

    # Inferred Stats
    inferred_years_experience: Optional[float] = Field(None, alias="inferredYearsExperience")
    inferred_salary_range: Optional[str] = Field(None, alias="inferredSalaryRange")
    salary_min: Optional[float] = Field(None, alias="salaryMin")
    salary_max: Optional[float] = Field(None, alias="salaryMax")

    # Skills & Histories
    skills: List[str] = Field(default_factory=list)
    skills_normalized: List[str] = Field(default_factory=list, alias="skillsNormalized")
    interests: List[str] = Field(default_factory=list)
    summary: Optional[str] = None
    experiences: List[ExperienceItem] = Field(default_factory=list)
    education: List[EducationItem] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)

    # Location
    location: LocationInfo

    # Full text search blob
    search_blob: Optional[str] = Field(None, alias="searchBlob")
    last_updated: Optional[str] = Field(None, alias="lastUpdated")

    class Config:
        populate_by_name = True


class ProfileSummaryResponse(BaseModel):
    id: str
    full_name: str = Field(..., alias="fullName")
    primary_job_title: Optional[str] = Field(None, alias="primaryJobTitle")
    primary_company_name: Optional[str] = Field(None, alias="primaryCompanyName")
    primary_company_industry: Optional[str] = Field(None, alias="primaryCompanyIndustry")
    location: LocationInfo
    inferred_years_experience: Optional[float] = Field(None, alias="inferredYearsExperience")
    inferred_salary_range: Optional[str] = Field(None, alias="inferredSalaryRange")
    skills: List[str] = Field(default_factory=list)
    highlights: Optional[Dict[str, List[str]]] = None

    class Config:
        populate_by_name = True


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total_items: int = Field(..., alias="totalItems")
    total_pages: int = Field(..., alias="totalPages")
    has_next_page: bool = Field(..., alias="hasNextPage")
    has_prev_page: bool = Field(..., alias="hasPrevPage")

    class Config:
        populate_by_name = True


class SearchExecutionMeta(BaseModel):
    engine: str
    execution_time_ms: float = Field(..., alias="executionTimeMs")

    class Config:
        populate_by_name = True


class SearchResponse(BaseModel):
    data: List[ProfileSummaryResponse]
    pagination: PaginationMeta
    meta: SearchExecutionMeta


class FacetBucket(BaseModel):
    key: str
    count: int


class FacetsData(BaseModel):
    industries: List[FacetBucket] = Field(default_factory=list)
    skills: List[FacetBucket] = Field(default_factory=list)
    countries: List[FacetBucket] = Field(default_factory=list)
    job_levels: List[FacetBucket] = Field(default_factory=list, alias="jobLevels")
    experience_tiers: List[FacetBucket] = Field(default_factory=list, alias="experienceTiers")

    class Config:
        populate_by_name = True


class FacetsResponse(BaseModel):
    facets: FacetsData
