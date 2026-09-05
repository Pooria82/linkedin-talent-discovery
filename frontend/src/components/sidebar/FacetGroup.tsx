import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { FacetBucket } from '../../types';

interface FacetGroupProps {
  title: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  defaultOpen?: boolean;
  initialLimit?: number;
}

function cleanFacetKey(key: string): string {
  if (!key) return '';
  let cleaned = key.trim();
  if (cleaned.startsWith("['") && cleaned.endsWith("']")) {
    cleaned = cleaned.slice(2, -2).trim();
  } else if (cleaned.startsWith('["') && cleaned.endsWith('"]')) {
    cleaned = cleaned.slice(2, -2).trim();
  }
  return cleaned;
}

export const FacetGroup: React.FC<FacetGroupProps> = ({
  title,
  buckets,
  selectedValues,
  onToggle,
  searchable = true,
  defaultOpen = true,
  initialLimit = 5,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [searchTerm, setSearchTerm] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  const validBuckets = buckets
    .map((b) => ({ ...b, displayKey: cleanFacetKey(b.key) }))
    .filter((b) => b.displayKey && b.displayKey !== '[]' && b.displayKey.toLowerCase() !== 'unknown');

  const filteredBuckets = validBuckets.filter((b) =>
    b.displayKey.toLowerCase().includes(searchTerm.toLowerCase().trim())
  );

  const displayedBuckets = isExpanded
    ? filteredBuckets
    : filteredBuckets.slice(0, initialLimit);

  const hasMore = filteredBuckets.length > initialLimit;

  if (validBuckets.length === 0) return null;

  return (
    <div
      style={{
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.85rem',
        marginBottom: '0.85rem',
      }}
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          background: 'none',
          border: 'none',
          padding: '0.35rem 0',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontWeight: 600,
          fontSize: '0.875rem',
          textAlign: 'left',
        }}
      >
        <span>{title}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          {selectedValues.length > 0 && (
            <span
              style={{
                background: 'var(--accent-primary)',
                color: '#ffffff',
                fontSize: '0.7rem',
                fontWeight: 700,
                width: '18px',
                height: '18px',
                borderRadius: '9999px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {selectedValues.length}
            </span>
          )}
          {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
        </div>
      </button>

      {/* Body */}
      {isOpen && (
        <div style={{ marginTop: '0.5rem' }}>
          {/* Search within facet */}
          {searchable && buckets.length > 6 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.5rem',
                background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '0.5rem',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Search size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Filter ${title.toLowerCase()}...`}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '0.75rem',
                  color: 'var(--text-primary)',
                  width: '100%',
                }}
              />
            </div>
          )}

          {/* List of buckets */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            {displayedBuckets.map((bucket) => {
              const isSelected = selectedValues.includes(bucket.key);
              return (
                <label
                  key={bucket.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: isSelected ? 600 : 400,
                    cursor: 'pointer',
                    padding: '0.25rem 0.35rem',
                    borderRadius: 'var(--radius-xs)',
                    background: isSelected ? 'var(--bg-tertiary)' : 'transparent',
                    userSelect: 'none',
                    transition: 'background 0.1s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggle(bucket.key)}
                      style={{
                        cursor: 'pointer',
                        accentColor: 'var(--accent-primary)',
                      }}
                    />
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '160px',
                      }}
                      title={bucket.displayKey || bucket.key}
                    >
                      {bucket.displayKey || bucket.key}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      color: isSelected ? 'var(--accent-primary)' : 'var(--text-muted)',
                      padding: '0.1rem 0.35rem',
                      background: isSelected ? 'var(--badge-blue-bg)' : 'var(--bg-primary)',
                      borderRadius: 'var(--radius-sm)',
                      flexShrink: 0,
                    }}
                  >
                    {bucket.count}
                  </span>
                </label>
              );
            })}

            {displayedBuckets.length === 0 && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '0.25rem' }}>
                No matches found
              </span>
            )}
          </div>

          {/* Show More / Show Less */}
          {hasMore && !searchTerm && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent-primary)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginTop: '0.4rem',
                padding: '0.2rem 0',
                display: 'block',
              }}
            >
              {isExpanded ? 'Show less' : `+ Show ${filteredBuckets.length - initialLimit} more`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
