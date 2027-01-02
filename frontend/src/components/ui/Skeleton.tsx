import type { ViewMode } from '../../lib/models';

export function Skeleton({ viewMode, count = 6 }: { viewMode: ViewMode; count?: number }) {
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
