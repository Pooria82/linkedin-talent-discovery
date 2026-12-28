import { LayoutGrid, List, Table2, Timer } from 'lucide-react';
import type { SearchParams } from '../../api/client';
import type { SearchResponse, ViewMode } from '../../types';
import { exportToCSV, exportToJSON } from '../../utils/export';

interface StatsBarProps {
  response: SearchResponse | null;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortBy: string;
  onSortChange: (sort: SearchParams['sortBy']) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
  isLoading: boolean;
}

export function StatsBar({
  response,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortChange,
  limit,
  onLimitChange,
  isLoading,
}: StatsBarProps) {
  const meta = response?.meta;
  const total = response?.pagination.totalItems;
  const disabled = isLoading || !response?.data.length;
  return (
    <div className="stats">
      <div role="status" className="row status">
        <h2>
          {isLoading
            ? 'Searching…'
            : total === undefined
              ? 'Search results'
              : total + ' ' + (total === 1 ? 'candidate' : 'candidates')}
        </h2>
        {!isLoading && meta && (
          <span className="row timing">
            <Timer size={15} /> {meta.executionTimeMs} ms on{' '}
            {meta.engine === 'database' ? 'SQLite' : 'Elasticsearch'}
            {meta.fallbackUsed ? ' (fallback · Elasticsearch unavailable)' : ''}
          </span>
        )}
      </div>
      <div className="row controls">
        <select
          aria-label="Sort results"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SearchParams['sortBy'])}
        >
          <option value="relevance">Best match</option>
          <option value="experience_desc">Most experienced</option>
          <option value="experience_asc">Least experienced</option>
          <option value="salary_desc">Highest salary</option>
          <option value="name_asc">Name A–Z</option>
        </select>
        <select
          aria-label="Results per page"
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}
        </select>
        <div className="row views">
          <button
            type="button"
            className="btn-ghost"
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            onClick={() => onViewModeChange('list')}
          >
            <List size={17} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            onClick={() => onViewModeChange('grid')}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Table view"
            aria-pressed={viewMode === 'table'}
            onClick={() => onViewModeChange('table')}
          >
            <Table2 size={17} />
          </button>
        </div>
        <div className="export row">
          Export page
          <button
            type="button"
            className="btn-ghost"
            disabled={disabled}
            onClick={() => response && exportToCSV(response.data)}
          >
            CSV
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={disabled}
            onClick={() => response && exportToJSON(response.data)}
          >
            JSON
          </button>
        </div>
      </div>
    </div>
  );
}
