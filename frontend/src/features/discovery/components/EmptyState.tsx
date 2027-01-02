import { SearchX } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

interface EmptyStateProps {
  onResetFilters: () => void;
  suggest: (q: string) => void;
  searchQuery: string;
  onOpenImport?: () => void;
}

export function EmptyState({ suggest, onResetFilters, searchQuery, onOpenImport }: EmptyStateProps) {
  return (
    <div className="empty">
      <SearchX aria-hidden="true" />
      <h3>No matching candidates{searchQuery && ' for “' + searchQuery + '”'}</h3>
      <p>Try a shorter keyword or remove a filter. Candidates must match every selected skill.</p>
      <Button variant="primary" onClick={onResetFilters}>
        Reset search and filters
      </Button>
      <div className="presets-row">
        {['Python', 'TypeScript', 'Figma', 'Backend Engineer'].map((q) => (
          <button type="button" key={q} aria-label={'Search for ' + q} onClick={() => suggest(q)}>
            {q}
          </button>
        ))}
      </div>
      {onOpenImport && (
        <Button variant="secondary" onClick={onOpenImport}>
          Import dataset
        </Button>
      )}
    </div>
  );
}
