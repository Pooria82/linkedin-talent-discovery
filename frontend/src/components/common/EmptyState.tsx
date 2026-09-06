import React from 'react';
import { SearchX, RotateCcw, Sparkles, FileUp } from 'lucide-react';

interface EmptyStateProps {
  onResetFilters: () => void;
  onSuggestionClick?: (suggestion: string) => void;
  searchQuery?: string;
  onOpenImport?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onResetFilters,
  onSuggestionClick,
  searchQuery,
  onOpenImport,
}) => {
  const suggestions = [
    'Software Engineer',
    'Data Scientist',
    'Product Manager',
    'Python',
    'Leadership',
    'Management',
  ];

  return (
    <div
      className="glass-panel"
      style={{
        padding: '3.5rem 2rem',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 'var(--radius-lg)',
        margin: '1.5rem 0',
      }}
    >
      {/* Visual Icon with Glow */}
      <div
        style={{
          width: '72px',
          height: '72px',
          borderRadius: 'var(--radius-full)',
          background: 'var(--badge-blue-bg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.25rem',
          boxShadow: '0 0 24px var(--accent-glow)',
        }}
      >
        <SearchX size={36} style={{ color: 'var(--accent-primary)' }} />
      </div>

      <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
        No matching candidates found
      </h3>

      <p
        style={{
          fontSize: '0.9rem',
          color: 'var(--text-secondary)',
          maxWidth: '520px',
          lineHeight: 1.6,
          marginBottom: '1.5rem',
        }}
      >
        {searchQuery ? (
          <>
            We couldn't find any profiles matching <strong style={{ color: 'var(--text-primary)' }}>"{searchQuery}"</strong> with the currently active filters.
          </>
        ) : (
          'No candidate profiles match your selected filter criteria.'
        )}
        <br />
        Try loosening your experience or salary range, removing some filters, or resetting all filters below.
      </p>

      {/* Suggested Queries */}
      <div style={{ marginBottom: '1.75rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            marginBottom: '0.6rem',
          }}
        >
          <Sparkles size={12} style={{ color: 'var(--accent-primary)' }} />
          <span>Try searching for:</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.4rem' }}>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSuggestionClick?.(s)}
              className="badge badge-blue"
              style={{
                cursor: 'pointer',
                border: 'none',
                padding: '0.3rem 0.65rem',
                fontSize: '0.75rem',
                transition: 'all 0.15s ease',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={onResetFilters}
          className="btn-primary"
          style={{ padding: '0.6rem 1.25rem' }}
        >
          <RotateCcw size={16} />
          <span>Reset All Filters</span>
        </button>

        {onOpenImport && (
          <button
            type="button"
            onClick={onOpenImport}
            className="btn-secondary"
            style={{ padding: '0.6rem 1.25rem' }}
          >
            <FileUp size={16} style={{ color: 'var(--accent-primary)' }} />
            <span>Import Dataset (.json, .csv, .txt)</span>
          </button>
        )}
      </div>
    </div>
  );
};
