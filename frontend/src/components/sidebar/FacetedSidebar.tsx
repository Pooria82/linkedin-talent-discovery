import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { FacetsResponse } from '../../types';
import { SearchParams } from '../../api/client';
import { FacetGroup } from './FacetGroup';
import { ExperienceSlider } from './ExperienceSlider';
import { ActiveFilters } from './ActiveFilters';

interface FacetedSidebarProps {
  facets?: FacetsResponse['facets'];
  filters: SearchParams;
  onFilterChange: (newFilters: Partial<SearchParams>) => void;
  onClearAll: () => void;
}

export const FacetedSidebar: React.FC<FacetedSidebarProps> = ({
  facets,
  filters,
  onFilterChange,
  onClearAll,
}) => {
  // Handlers for specific facet toggles
  const handleToggleSkill = (skill: string) => {
    const current = filters.skills || [];
    const updated = current.includes(skill)
      ? current.filter((s) => s !== skill)
      : [...current, skill];
    onFilterChange({ skills: updated, page: 1 });
  };

  const handleToggleJobTitle = (title: string) => {
    const updated = filters.jobTitle === title ? undefined : title;
    onFilterChange({ jobTitle: updated, page: 1 });
  };

  const handleToggleCompany = (company: string) => {
    const updated = filters.company === company ? undefined : company;
    onFilterChange({ company: updated, page: 1 });
  };

  const handleToggleIndustry = (industry: string) => {
    const updated = filters.industry === industry ? undefined : industry;
    onFilterChange({ industry: updated, page: 1 });
  };

  const handleToggleCountry = (country: string) => {
    const updated = filters.country === country ? undefined : country;
    onFilterChange({ country: updated, page: 1 });
  };

  const handleExperienceChange = (min?: number, max?: number) => {
    onFilterChange({ minExperience: min, maxExperience: max, page: 1 });
  };

  const handleRemoveFilter = (key: keyof SearchParams, value?: string) => {
    if (key === 'skills' && value) {
      const updated = (filters.skills || []).filter((s) => s !== value);
      onFilterChange({ skills: updated, page: 1 });
    } else {
      onFilterChange({ [key]: undefined, page: 1 });
    }
  };

  // Format facet buckets safely
  const jobTitleBuckets = facets?.jobTitles || [];
  const skillBuckets = facets?.skills || [];
  const companyBuckets = facets?.companies || [];
  const industryBuckets = facets?.industries || [];
  const countryBuckets = facets?.countries || [];

  return (
    <aside
      className="glass-panel"
      style={{
        width: '100%',
        maxWidth: '320px',
        padding: '1.25rem',
        alignSelf: 'flex-start',
        position: 'sticky',
        top: '88px',
        maxHeight: 'calc(100vh - 104px)',
        overflowY: 'auto',
      }}
    >
      {/* Sidebar Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Filter size={18} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Filter Candidates</h2>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="btn-ghost"
          style={{ fontSize: '0.75rem', padding: '0.2rem 0.4rem' }}
          title="Reset all filters"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>
      </div>

      {/* Active Filter Chips */}
      <ActiveFilters
        filters={filters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={onClearAll}
      />

      {/* Experience Range Slider */}
      <ExperienceSlider
        minExperience={filters.minExperience}
        maxExperience={filters.maxExperience}
        onChange={handleExperienceChange}
      />

      {/* Job Title Facets */}
      <FacetGroup
        title="Job Title"
        buckets={jobTitleBuckets}
        selectedValues={filters.jobTitle ? [filters.jobTitle] : []}
        onToggle={handleToggleJobTitle}
        initialLimit={5}
        searchable={true}
        defaultOpen={true}
      />

      {/* Skills Facets (Multi-select) */}
      <FacetGroup
        title="Skills"
        buckets={skillBuckets}
        selectedValues={filters.skills || []}
        onToggle={handleToggleSkill}
        initialLimit={6}
        searchable={true}
        defaultOpen={true}
      />

      {/* Company Facets */}
      <FacetGroup
        title="Company"
        buckets={companyBuckets}
        selectedValues={filters.company ? [filters.company] : []}
        onToggle={handleToggleCompany}
        initialLimit={5}
        searchable={true}
        defaultOpen={false}
      />

      {/* Industry Facets */}
      <FacetGroup
        title="Industry"
        buckets={industryBuckets}
        selectedValues={filters.industry ? [filters.industry] : []}
        onToggle={handleToggleIndustry}
        initialLimit={5}
        searchable={true}
        defaultOpen={false}
      />

      {/* Country / Location Facets */}
      <FacetGroup
        title="Location"
        buckets={countryBuckets}
        selectedValues={filters.country ? [filters.country] : []}
        onToggle={handleToggleCountry}
        initialLimit={5}
        searchable={true}
        defaultOpen={false}
      />
    </aside>
  );
};
