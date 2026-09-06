import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutGrid,
  List,
  FileSpreadsheet,
  FileCode,
  FileUp,
  ArrowUpDown,
  Zap,
  Loader2,
  ChevronDown,
  Check,
} from 'lucide-react';
import { SearchResponse } from '../../types';
import { exportToCSV, exportToJSON } from '../../utils/export';

interface StatsBarProps {
  response?: SearchResponse | null;
  viewMode: 'grid' | 'table';
  onViewModeChange: (mode: 'grid' | 'table') => void;
  sortBy: string;
  onSortChange: (sort: any) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
  isLoading?: boolean;
  onOpenImport?: () => void;
}

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Best Match' },
  { value: 'experience_desc', label: 'Most Experienced' },
  { value: 'experience_asc', label: 'Least Experienced' },
  { value: 'salary_desc', label: 'Highest Salary' },
  { value: 'name_asc', label: 'Name (A-Z)' },
];

export const StatsBar: React.FC<StatsBarProps> = ({
  response,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortChange,
  limit,
  onLimitChange,
  isLoading = false,
  onOpenImport,
}) => {
  const totalItems = response?.pagination.totalItems ?? 0;
  const executionTimeMs = response?.meta.executionTimeMs ?? 0;
  const engine = response?.meta.engine ?? 'database';
  const fallbackUsed = response?.meta.fallback_used ?? false;
  const profiles = response?.data || [];

  const [isSortOpen, setIsSortOpen] = useState(false);
  const [exportedType, setExportedType] = useState<'csv' | 'json' | null>(null);
  const sortRef = useRef<HTMLDivElement>(null);

  // Close sort menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(event.target as Node)) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || 'Best Match';

  const handleExportJSON = () => {
    if (profiles.length > 0) {
      exportToJSON(profiles);
      setExportedType('json');
      setTimeout(() => setExportedType(null), 1800);
    }
  };

  const handleExportCSV = () => {
    if (profiles.length > 0) {
      exportToCSV(profiles);
      setExportedType('csv');
      setTimeout(() => setExportedType(null), 1800);
    }
  };

  const handleSelectSort = (value: string) => {
    onSortChange(value);
    setIsSortOpen(false);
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
        position: 'relative',
        zIndex: 20,
      }}
    >
      {/* Left: Total items & latency badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Showing</span>
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            style={{
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.2rem 0.4rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>per page of</span>
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {totalItems.toLocaleString()}
          </span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            candidates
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
                {fallbackUsed && (
                  <span
                    style={{
                      marginLeft: '0.35rem',
                      padding: '0.1rem 0.35rem',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--badge-amber-bg)',
                      color: 'var(--badge-amber-text)',
                      fontSize: '0.65rem',
                      fontWeight: 600,
                    }}
                  >
                    failover
                  </span>
                )}
              </span>
            </div>
          )
        )}
      </div>

      {/* Right: Sort Dropdown, View Switcher & Export */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        {/* Custom Glassmorphic Sort Dropdown */}
        <div ref={sortRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setIsSortOpen(!isSortOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: 'var(--bg-tertiary)',
              padding: '0.35rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            aria-haspopup="listbox"
            aria-expanded={isSortOpen}
          >
            <ArrowUpDown size={13} style={{ color: 'var(--accent-primary)' }} />
            <span>{currentSortLabel}</span>
            <ChevronDown
              size={14}
              style={{
                color: 'var(--text-muted)',
                transform: isSortOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease',
              }}
            />
          </button>

          {/* Floating Dropdown Menu */}
          {isSortOpen && (
            <div
              className="chip-animate"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                minWidth: '185px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                padding: '0.35rem',
                zIndex: 50,
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              }}
              role="listbox"
            >
              {SORT_OPTIONS.map((option) => {
                const isSelected = option.value === sortBy;
                return (
                  <div
                    key={option.value}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectSort(option.value)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.45rem 0.7rem',
                      borderRadius: 'var(--radius-xs)',
                      fontSize: '0.8rem',
                      fontWeight: isSelected ? 600 : 400,
                      color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                      background: isSelected ? 'var(--badge-blue-bg)' : 'transparent',
                      cursor: 'pointer',
                      transition: 'all 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'var(--bg-tertiary)';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <span>{option.label}</span>
                    {isSelected && <Check size={14} style={{ color: 'var(--accent-primary)' }} />}
                  </div>
                );
              })}
            </div>
          )}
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

        {/* Action Buttons: Import & Export */}
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          {onOpenImport && (
            <button
              type="button"
              onClick={onOpenImport}
              className="btn-secondary"
              style={{
                fontSize: '0.75rem',
                padding: '0.35rem 0.65rem',
                cursor: 'pointer',
                color: 'var(--text-primary)',
              }}
              title="Import candidate dataset (JSON, CSV, TXT)"
            >
              <FileUp size={14} style={{ color: 'var(--accent-primary)' }} />
              <span>Import</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={profiles.length === 0}
            className="btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.35rem 0.65rem',
              opacity: profiles.length === 0 ? 0.45 : 1,
              cursor: profiles.length === 0 ? 'not-allowed' : 'pointer',
            }}
            title="Export filtered results to CSV"
          >
            <FileSpreadsheet size={14} style={{ color: 'var(--badge-emerald-text)' }} />
            <span>{exportedType === 'csv' ? 'Exported!' : 'CSV'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            disabled={profiles.length === 0}
            className="btn-secondary"
            style={{
              fontSize: '0.75rem',
              padding: '0.35rem 0.65rem',
              opacity: profiles.length === 0 ? 0.45 : 1,
              cursor: profiles.length === 0 ? 'not-allowed' : 'pointer',
            }}
            title="Export filtered results to JSON"
          >
            <FileCode size={14} style={{ color: 'var(--badge-blue-text)' }} />
            <span>{exportedType === 'json' ? 'Exported!' : 'JSON'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
