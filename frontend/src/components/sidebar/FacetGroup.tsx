import React, { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { FacetBucket } from '../../types';
import { CustomCheckbox } from '../common/CustomCheckbox';
import { CustomRadio } from '../common/CustomRadio';

interface FacetGroupProps {
  title: string;
  buckets: FacetBucket[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  defaultOpen?: boolean;
  initialLimit?: number;
  isMulti?: boolean;
}

function isValidFacetKey(key: string): boolean {
  if (!key) return false;
  const k = key.trim();
  if (k.startsWith('{') || k.startsWith('[') || k.includes("{'") || k.includes('{"')) return false;
  if (k === '[]' || k === '{}' || k.toLowerCase() === 'unknown' || k.toLowerCase() === 'none') return false;
  if (k.length > 60) return false;
  return true;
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
  isMulti = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [searchTerm, setSearchTerm] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [animationParent] = useAutoAnimate();

  const toTitleCase = (str: string) => {
    return str.replace(
      /\w\S*/g,
      (text) => text.charAt(0).toUpperCase() + text.substring(1).toLowerCase()
    );
  };

  const validBuckets = buckets
    .filter((b) => isValidFacetKey(b.key))
    .map((b) => ({ ...b, displayKey: cleanFacetKey(b.key) }))
    .filter((b) => isValidFacetKey(b.displayKey));

  const lowerSelectedValues = selectedValues.map((v) => v.toLowerCase());
  const bucketKeysLower = new Set(validBuckets.map((b) => b.key.toLowerCase()));
  
  const missingSelectedBuckets = selectedValues
    .filter((val) => !bucketKeysLower.has(val.toLowerCase()) && isValidFacetKey(val))
    .map((val) => ({
      key: val,
      displayKey: toTitleCase(cleanFacetKey(val)),
      count: 0,
    }));

  const allBuckets = [
    ...validBuckets.map(b => ({ ...b, displayKey: toTitleCase(b.displayKey) })), 
    ...missingSelectedBuckets
  ];

  const sortedFilteredBuckets = [...allBuckets]
    .filter((b) => b.displayKey.toLowerCase().includes(searchTerm.toLowerCase().trim()))
    .filter((b) => b.count > 0 || lowerSelectedValues.includes(b.key.toLowerCase()))
    .sort((a, b) => {
      const aSelected = lowerSelectedValues.includes(a.key.toLowerCase());
      const bSelected = lowerSelectedValues.includes(b.key.toLowerCase());
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return b.count - a.count;
    });

  const displayedBuckets = isExpanded
    ? sortedFilteredBuckets
    : sortedFilteredBuckets.slice(0, initialLimit);

  const hasMore = sortedFilteredBuckets.length > initialLimit;

  return (
    <div
      style={{
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.85rem',
        marginBottom: '0.85rem',
      }}
    >
      {/* Header Button with Smooth Interaction */}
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
          padding: '0.4rem 0.2rem',
          borderRadius: 'var(--radius-xs)',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontWeight: 600,
          fontSize: '0.875rem',
          textAlign: 'left',
          transition: 'color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--accent-primary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--text-primary)';
        }}
        aria-expanded={isOpen}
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
                minWidth: '18px',
                height: '18px',
                padding: '0 4px',
                borderRadius: '9999px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {selectedValues.length}
            </span>
          )}
          <ChevronDown
            size={16}
            className={`accordion-chevron ${isOpen ? 'is-open' : ''}`}
            style={{ color: 'var(--text-muted)' }}
          />
        </div>
      </button>

      {/* Animated Accordion Body */}
      <div className={`accordion-collapse ${isOpen ? 'is-open' : ''}`}>
        <div className="accordion-inner">
          {/* Search within facet */}
          {searchable && validBuckets.length > 6 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.35rem 0.55rem',
                background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-sm)',
                marginTop: '0.35rem',
                marginBottom: '0.5rem',
                border: '1px solid var(--border-subtle)',
                transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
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
          <div ref={animationParent as React.LegacyRef<HTMLDivElement>} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.35rem' }}>
            {displayedBuckets.map((bucket, idx) => {
              const isSelected = lowerSelectedValues.includes(bucket.key.toLowerCase());
              const isNextUnselected =
                idx < displayedBuckets.length - 1 &&
                isSelected &&
                !lowerSelectedValues.includes(displayedBuckets[idx + 1].key.toLowerCase());

              return (
                <React.Fragment key={bucket.key}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onToggle(bucket.key)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      onToggle(bucket.key);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.8rem',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: isSelected ? 600 : 400,
                    cursor: 'pointer',
                    padding: '0.28rem 0.4rem',
                    borderRadius: 'var(--radius-xs)',
                    background: isSelected ? 'var(--bg-tertiary)' : 'transparent',
                    userSelect: 'none',
                    transition: 'all 0.12s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'var(--border-subtle)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden', pointerEvents: 'none' }}>
                    {isMulti ? (
                      <CustomCheckbox
                        checked={isSelected}
                        onChange={() => {}}
                        ariaLabel={bucket.displayKey || bucket.key}
                      />
                    ) : (
                      <CustomRadio
                        checked={isSelected}
                        onChange={() => {}}
                        ariaLabel={bucket.displayKey || bucket.key}
                      />
                    )}
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: isMulti ? '160px' : '180px',
                        fontSize: '0.82rem',
                        textTransform: 'capitalize',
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
                      padding: '0.1rem 0.4rem',
                      background: isSelected ? 'var(--badge-blue-bg)' : 'var(--bg-primary)',
                      borderRadius: 'var(--radius-sm)',
                      flexShrink: 0,
                      fontWeight: 600,
                      pointerEvents: 'none',
                    }}
                  >
                    {bucket.count > 0 ? bucket.count : '-'}
                  </span>
                </div>
                {isNextUnselected && (
                  <div
                    style={{
                      height: '1px',
                      background: 'rgba(255, 255, 255, 0.18)',
                      margin: '0.4rem 0',
                    }}
                  />
                )}
                </React.Fragment>
              );
            })}

            {displayedBuckets.length === 0 && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '0.4rem', fontStyle: 'italic' }}>
                {searchTerm ? 'No matches found' : 'No matching options'}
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
                marginTop: '0.45rem',
                padding: '0.25rem 0',
                display: 'block',
                transition: 'opacity 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
            >
              {isExpanded ? 'Show less' : `+ Show ${sortedFilteredBuckets.length - initialLimit} more`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
