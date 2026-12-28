import type { ViewMode } from '../../types';
export function SkeletonLoader({ viewMode, count = 6 }: { viewMode: ViewMode; count?: number }) {
  return (
    <div aria-hidden="true" className={'placeholder ' + viewMode}>
      {Array.from({ length: count }, (_, n) => n).map((n) => (
        <div className="skeleton-row" key={n}>
          <i />
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
