import type React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationInfo } from '../../types';

interface PaginationProps {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ pagination, onPageChange }) => {
  const { page, totalPages, hasNextPage, hasPrevPage, totalItems } = pagination;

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
    <nav
      aria-label="Result pages"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1.25rem 0',
        gap: '1rem',
        marginTop: '1rem',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      {/* Page Navigation */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.35rem',
        }}
      >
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
        {getPageNumbers().map((p, idx, pages) => {
          if (p === '...') {
            return (
              <span
                key={`dots-${pages[idx - 1]}`}
                style={{ padding: '0 0.35rem', color: 'var(--text-muted)' }}
              >
                ...
              </span>
            );
          }

          const isCurrent = p === page;
          return (
            <button
              key={`page-${p}`}
              type="button"
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={'Page ' + p}
              onClick={() => onPageChange(Number(p))}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid',
                borderColor: isCurrent ? 'var(--accent-active)' : 'var(--border-subtle)',
                background: isCurrent ? 'var(--accent-active)' : 'var(--bg-tertiary)',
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
    </nav>
  );
};
