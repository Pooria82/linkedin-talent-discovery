import React from 'react';
import {
  LayoutGrid,
  List,
  FileSpreadsheet,
  FileCode,
  ArrowUpDown,
  Zap,
  Loader2,
} from 'lucide-react';
import { SearchResponse } from '../../types';
import { exportToCSV, exportToJSON } from '../../utils/export';

interface StatsBarProps {
  response?: SearchResponse | null;
  viewMode: 'grid' | 'table';
  onViewModeChange: (mode: 'grid' | 'table') => void;
  sortBy: string;
  onSortChange: (sort: any) => void;
  isLoading?: boolean;
}

export const StatsBar: React.FC<StatsBarProps> = ({
  response,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortChange,
  isLoading = false,
}) => {
  const totalItems = response?.pagination.totalItems ?? 0;
  const executionTimeMs = response?.meta.executionTimeMs ?? 0;
  const engine = response?.meta.engine ?? 'elasticsearch';
  const profiles = response?.data || [];

  const handleExportJSON = () => {
    if (profiles.length > 0) exportToJSON(profiles);
  };

  const handleExportCSV = () => {
    if (profiles.length > 0) exportToCSV(profiles);
  };

  return (
    <div
      className="glass-panel"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '0.75rem 1.25rem',
        marginBottom: '1.25rem',
        gap: '0.75rem',
        borderRadius: 'var(--radius-md)',
      }}
    >
      {/* Left: Total items & latency badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div>
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {totalItems.toLocaleString()}
          </span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginLeft: '0.35rem' }}>
            candidates found
          </span>
        </div>

        {/* Execution Latency & Live Refetching Status */}
        {isLoading ? (
          <div
            className="chip-animate"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.2rem 0.65rem',
              background: 'var(--badge-blue-bg)',
              border: '1px solid rgba(59, 130, 246, 0.25)',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.75rem',
              color: 'var(--badge-blue-text)',
            }}
          >
            <Loader2 size={12} className="spinner" />
            <span>Updating...</span>
          </div>
        ) : (
          response && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.2rem 0.6rem',
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
              }}
            >
              <Zap size={12} style={{ color: 'var(--badge-amber-text)' }} />
              <span>
                {executionTimeMs.toFixed(1)}ms via{' '}
                <strong style={{ color: 'var(--text-secondary)' }}>
                  {engine === 'elasticsearch' ? 'Elasticsearch' : 'Database FTS'}
                </strong>
              </span>
            </div>
          )
        )}
      </div>

      {/* Right: Sort, View Switcher & 1-Click Export */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        {/* Sort Dropdown */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            background: 'var(--bg-tertiary)',
            padding: '0.3rem 0.6rem',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <ArrowUpDown size={14} style={{ color: 'var(--text-muted)' }} />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <option value="relevance">Best Match</option>
            <option value="experience_desc">Most Experienced</option>
            <option value="experience_asc">Least Experienced</option>
            <option value="salary_desc">Highest Salary</option>
            <option value="name_asc">Name (A-Z)</option>
          </select>
        </div>

        {/* View Switcher: Grid vs Table */}
        <div
          style={{
            display: 'flex',
            background: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.2rem',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '0.3rem 0.5rem',
              border: 'none',
              borderRadius: 'var(--radius-xs)',
              cursor: 'pointer',
              background: viewMode === 'grid' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'grid' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.15s ease',
            }}
            title="Grid View"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('table')}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '0.3rem 0.5rem',
              border: 'none',
              borderRadius: 'var(--radius-xs)',
              cursor: 'pointer',
              background: viewMode === 'table' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'table' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.15s ease',
            }}
            title="Table View"
          >
            <List size={15} />
          </button>
        </div>

        {/* 1-Click Export Buttons */}
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={profiles.length === 0}
            className="btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.35rem 0.65rem',
              opacity: profiles.length === 0 ? 0.5 : 1,
            }}
            title="Export filtered results to CSV"
          >
            <FileSpreadsheet size={14} style={{ color: 'var(--badge-emerald-text)' }} />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            disabled={profiles.length === 0}
            className="btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.35rem 0.65rem',
              opacity: profiles.length === 0 ? 0.5 : 1,
            }}
            title="Export filtered results to JSON"
          >
            <FileCode size={14} style={{ color: 'var(--badge-blue-text)' }} />
            <span>JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
};
