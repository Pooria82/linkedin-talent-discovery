import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ChevronDown,
  Download,
  FileJson,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Table2,
} from 'lucide-react';
import { CopyLink, useToast } from '../../../components/ui/Toast';
import { exportToCSV, exportToJSON } from '../../../lib/helpers/export';
import type { SearchParams, SearchResponse, ViewMode } from '../../../lib/models';

interface ResultsToolbarProps {
  shareURL: string;
  response: SearchResponse | null;
  viewMode: ViewMode;
  onViewModeChange: (view: ViewMode) => void;
  sortBy: string;
  onSortChange: (sort: SearchParams['sortBy']) => void;
  isLoading: boolean;
  databaseOnly: boolean;
}

function DownloadPage({ response, disabled }: { response: SearchResponse | null; disabled: boolean }) {
  const notify = useToast();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function dismiss(e: Event) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function handleEscape(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Escape') close();
  }

  return (
    <div ref={ref} className="export">
      <button
        type="button"
        onKeyDown={handleEscape}
        className="btn-secondary"
        ref={trigger}
        disabled={disabled}
        aria-label="Export page"
        aria-expanded={open && !disabled}
        onClick={() => setOpen(!open)}
        title="Export this page"
      >
        <Download size={15} aria-hidden="true" /> <span>Export</span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && response && !disabled && (
        <div className="downloads">
          <p>Current page ({response.data.length})</p>
          <button
            type="button"
            onKeyDown={handleEscape}
            aria-label="CSV"
            onClick={() => {
              exportToCSV(response.data);
              notify({ message: 'CSV download started' });
              close();
            }}
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            onKeyDown={handleEscape}
            aria-label="JSON"
            onClick={() => {
              exportToJSON(response.data);
              notify({ message: 'JSON download started' });
              close();
            }}
          >
            <FileJson size={15} aria-hidden="true" />
            JSON
          </button>
        </div>
      )}
    </div>
  );
}

const modes = [
  ['list', 'List', List],
  ['grid', 'Grid', LayoutGrid],
  ['table', 'Table', Table2],
] as const;

export function ResultsToolbar({
  shareURL,
  response,
  viewMode,
  onViewModeChange,
  sortBy,
  onSortChange,
  isLoading,
  databaseOnly,
}: ResultsToolbarProps) {
  const meta = response?.meta;
  const total = response?.pagination.totalItems;
  return (
    <div className="stats">
      <div role="status" className="status">
        <h2>
          {isLoading
            ? 'Searching…'
            : total === undefined
              ? 'Search results'
              : total.toLocaleString('en-US') + (total === 1 ? ' candidate' : ' candidates')}
        </h2>
        {!isLoading && total !== undefined && (
          <span className="outlined-matches" aria-hidden="true">
            {total.toLocaleString('en-US')} MATCHES
          </span>
        )}
        {!isLoading && meta && (
          <span className="timing">
            <span className="signal" data-degraded={!!meta.fallbackUsed} />
            <span>
              {meta.engine === 'database' ? (databaseOnly ? 'SQLite FTS5' : 'SQLite') : 'Elasticsearch'}
            </span>
            <span>{meta.executionTimeMs} ms</span>
            {meta.fallbackUsed && <strong>SQLite fallback (Elasticsearch unavailable)</strong>}
          </span>
        )}
      </div>
      <div className="controls">
        <label className="sort">
          <ArrowDownWideNarrow size={15} aria-hidden="true" />
          <select
            aria-label="Sort results"
            name="sortBy"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SearchParams['sortBy'])}
          >
            <option value="relevance">Best match</option>
            <option value="experience_desc">Most experience</option>
            <option value="experience_asc">Least experience</option>
            <option value="salary_desc">Highest salary</option>
            <option value="name_asc">Name A–Z</option>
          </select>
          <ChevronDown size={13} aria-hidden="true" />
        </label>
        <fieldset aria-label="Results layout" className="views">
          {modes.map(([mode, label, Icon]) => (
            <button
              type="button"
              key={mode}
              title={label + ' view'}
              aria-label={label + ' view'}
              aria-pressed={viewMode === mode}
              onClick={() => onViewModeChange(mode)}
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
        </fieldset>
        <CopyLink url={shareURL} disabled={isLoading} />
        <DownloadPage response={response} disabled={isLoading || !response?.data.length} />
      </div>
    </div>
  );
}
