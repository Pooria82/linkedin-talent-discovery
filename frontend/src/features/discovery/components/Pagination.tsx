import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Select } from '../../../components/ui/Select';
import type { PaginationInfo } from '../../../lib/models';

interface PaginationProps {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function pageWindow({ page, totalPages }: Pick<PaginationInfo, 'page' | 'totalPages'>) {
  const result: (number | string)[] = [];
  const start = totalPages <= 7 ? 2 : Math.min(Math.max(2, page - 1), totalPages - 3);
  if (totalPages > 0) result.push(1);
  if (start > 2) result.push('earlier');
  for (let n = start; n < totalPages && (totalPages <= 7 || n < start + 3); n++) result.push(n);
  if (totalPages > 7 && start + 3 < totalPages) result.push('later');
  if (totalPages > 1) result.push(totalPages);
  return result;
}

export function Pagination({ pagination: p, onPageChange, onLimitChange }: PaginationProps) {
  const first = (p.page - 1) * p.limit + 1;
  return (
    <nav className="pager" aria-label="Result pages">
      <span>
        {first}–{Math.min(p.totalItems, first + p.limit - 1)} of {p.totalItems}
      </span>
      <div className="pages">
        <button
          type="button"
          onClick={() => onPageChange(p.page - 1)}
          aria-label="Previous page"
          disabled={!p.hasPrevPage}
        >
          <ChevronLeft size={17} />
        </button>
        {pageWindow(p).map((n) =>
          typeof n === 'number' ? (
            <button
              key={n}
              type="button"
              aria-current={n === p.page ? 'page' : undefined}
              aria-label={'Page ' + n}
              onClick={() => onPageChange(n)}
            >
              {n}
            </button>
          ) : (
            <span key={n}>…</span>
          ),
        )}
        <button
          type="button"
          onClick={() => onPageChange(p.page + 1)}
          aria-label="Next page"
          disabled={!p.hasNextPage}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <Select
        containerClassName="pager-select"
        aria-label="Results per page"
        name="pageSize"
        value={p.limit}
        onChange={(e) => onLimitChange(Number(e.target.value))}
      >
        {[...new Set([10, 20, 50, 100, p.limit])].map((n) => (
          <option key={n} value={n}>
            {n} per page
          </option>
        ))}
      </Select>
    </nav>
  );
}
