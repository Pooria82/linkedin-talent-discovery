import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { FacetsResponse } from '../../types';
import { SearchParams } from '../../api/client';
import { FacetGroup } from './FacetGroup';
import { ExperienceSlider } from './ExperienceSlider';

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
    const lowerSkill = skill.toLowerCase();
    const updated = current.some(s => s.toLowerCase() === lowerSkill)
      ? current.filter((s) => s.toLowerCase() !== lowerSkill)
      : [...current, skill];
    onFilterChange({ skills: updated, page: 1 });
  };

  const handleToggleJobTitle = (title: string) => {
    const isSame = filters.jobTitle && filters.jobTitle.toLowerCase() === title.toLowerCase();
    onFilterChange({ jobTitle: isSame ? undefined : title, page: 1 });
  };

  const handleToggleCompany = (company: string) => {
    const isSame = filters.company && filters.company.toLowerCase() === company.toLowerCase();
    onFilterChange({ company: isSame ? undefined : company, page: 1 });
  };

  const handleToggleIndustry = (industry: string) => {
    const isSame = filters.industry && filters.industry.toLowerCase() === industry.toLowerCase();
    onFilterChange({ industry: isSame ? undefined : industry, page: 1 });
  };

  const handleToggleCountry = (country: string) => {
    const isSame = filters.country && filters.country.toLowerCase() === country.toLowerCase();
    onFilterChange({ country: isSame ? undefined : country, page: 1 });
  };

  const handleExperienceChange = (min?: number, max?: number) => {
    onFilterChange({ minExperience: min, maxExperience: max, page: 1 });
  };



  // Format facet buckets safely
  const jobTitleBuckets = facets?.jobTitles || [];
  const skillBuckets = facets?.skills || [];
  const companyBuckets = facets?.companies || [];
  const industryBuckets = facets?.industries || [];
  const countryBuckets = facets?.countries || [];

  const [isResetting, setIsResetting] = React.useState(false);

  const activeCount = [
    filters.jobTitle,
    filters.company,
    filters.industry,
    filters.country,
    ...(filters.skills || []),
    (filters.minExperience && filters.minExperience > 0) || (filters.maxExperience && filters.maxExperience < 30) ? 'exp' : null,
  ].filter(Boolean).length;

  const handleReset = () => {
    if (activeCount === 0) return;
    setIsResetting(true);
    onClearAll();
    setTimeout(() => setIsResetting(false), 450);
  };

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
          {activeCount > 0 && (
            <span
              className="badge badge-blue chip-animate"
              style={{
                fontSize: '0.7rem',
                padding: '0.12rem 0.48rem',
                fontWeight: 700,
                borderRadius: 'var(--radius-full)',
              }}
            >
              {activeCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={activeCount === 0}
          className="btn-ghost"
          style={{
            fontSize: '0.75rem',
            padding: '0.2rem 0.45rem',
            opacity: activeCount === 0 ? 0.35 : 1,
            cursor: activeCount === 0 ? 'default' : 'pointer',
            transition: 'all 0.15s ease',
          }}
          title={activeCount === 0 ? 'No active filters' : 'Reset all filters'}
        >
          <RotateCcw size={12} className={isResetting ? 'spin-once' : ''} />
          <span>Reset</span>
        </button>
      </div>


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
        defaultOpen={false}
      />

      {/* Skills Facets (Multi-select) */}
      <FacetGroup
        title="Skills"
        buckets={skillBuckets}
        selectedValues={filters.skills || []}
        onToggle={handleToggleSkill}
        initialLimit={6}
        searchable={true}
        defaultOpen={false}
        isMulti={true}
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
