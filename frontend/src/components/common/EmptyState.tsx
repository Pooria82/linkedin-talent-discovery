import { SearchX } from 'lucide-react';

interface Props {
  onResetFilters: () => void;
  searchQuery: string;
  onOpenImport?: () => void;
}
export function EmptyState({ onResetFilters, searchQuery, onOpenImport }: Props) {
  return (
    <div className="glass-panel empty">
      <SearchX aria-hidden="true" />
      <h3>No matching candidates{searchQuery && ' for “' + searchQuery + '”'}</h3>
      <p>Try a shorter keyword or remove a filter. Candidates must match every selected skill.</p>
      <button type="button" className="btn-primary" onClick={onResetFilters}>
        Reset search and filters
      </button>
      {onOpenImport && (
        <button type="button" className="btn-secondary" onClick={onOpenImport}>
          Import dataset
        </button>
      )}
    </div>
  );
}
