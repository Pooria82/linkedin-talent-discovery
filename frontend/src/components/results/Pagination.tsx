import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationInfo } from '../../types';

interface PaginationProps {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  pagination,
  onPageChange,
  onLimitChange,
}) => {
  const { page, totalPages, hasNextPage, hasPrevPage, limit, totalItems } = pagination;

  if (totalItems === 0) return null;

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.25rem 0',
        gap: '1rem',
        marginTop: '1rem',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      {/* Items per page selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        <span>Showing</span>
        <select
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          style={{
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.25rem 0.5rem',
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          <option value={10}>10 per page</option>
          <option value={20}>20 per page</option>
          <option value={50}>50 per page</option>
        </select>
        <span>of {totalItems.toLocaleString()} candidates</span>
      </div>

      {/* Page Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        {/* Prev Button */}
        <button
          type="button"
          disabled={!hasPrevPage}
          onClick={() => onPageChange(page - 1)}
          className="btn-secondary"
          style={{
            padding: '0.35rem 0.6rem',
            opacity: hasPrevPage ? 1 : 0.4,
            cursor: hasPrevPage ? 'pointer' : 'not-allowed',
          }}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>

        {/* Numbered Buttons */}
        {getPageNumbers().map((p, idx) => {
          if (p === '...') {
            return (
              <span key={`dots-${idx}`} style={{ padding: '0 0.35rem', color: 'var(--text-muted)' }}>
                ...
              </span>
            );
          }

          const isCurrent = p === page;
          return (
            <button
              key={`page-${p}`}
              type="button"
              onClick={() => onPageChange(Number(p))}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)',
                background: isCurrent ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                color: isCurrent ? '#ffffff' : 'var(--text-secondary)',
                fontSize: '0.85rem',
                fontWeight: isCurrent ? 700 : 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.1s ease',
              }}
            >
              {p}
            </button>
          );
        })}

        {/* Next Button */}
        <button
          type="button"
          disabled={!hasNextPage}
          onClick={() => onPageChange(page + 1)}
          className="btn-secondary"
          style={{
            padding: '0.35rem 0.6rem',
            opacity: hasNextPage ? 1 : 0.4,
            cursor: hasNextPage ? 'pointer' : 'not-allowed',
          }}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};
