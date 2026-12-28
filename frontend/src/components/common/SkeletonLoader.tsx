import type React from 'react';

interface SkeletonLoaderProps {
  viewMode?: 'grid' | 'table';
  count?: number;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({ viewMode = 'grid', count = 6 }) => {
  if (viewMode === 'table') {
    return (
      <div className="glass-panel" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {Array.from({ length: count }, (_, index) => index).map((i) => (
            <div
              key={`skel-row-${i}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                padding: '0.5rem 0',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div
                className="skeleton"
                style={{ width: '36px', height: '36px', borderRadius: '9999px', flexShrink: 0 }}
              />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div className="skeleton" style={{ width: '30%', height: '14px' }} />
                <div className="skeleton" style={{ width: '20%', height: '10px' }} />
              </div>
              <div className="skeleton" style={{ width: '15%', height: '12px' }} />
              <div className="skeleton" style={{ width: '15%', height: '12px' }} />
              <div className="skeleton" style={{ width: '10%', height: '12px' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 312px), 1fr))',
        gap: '1.25rem',
        marginBottom: '1.5rem',
      }}
    >
      {Array.from({ length: count }, (_, index) => index).map((i) => (
        <div
          key={`skel-card-${i}`}
          className="glass-card"
          style={{
            padding: '1.25rem',
            height: '240px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', gap: '0.85rem', marginBottom: '1rem' }}>
              <div
                className="skeleton"
                style={{ width: '46px', height: '46px', borderRadius: '9999px', flexShrink: 0 }}
              />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="skeleton" style={{ width: '60%', height: '16px' }} />
                <div className="skeleton" style={{ width: '40%', height: '12px' }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '1rem' }}>
              <div className="skeleton" style={{ width: '50%', height: '10px' }} />
              <div className="skeleton" style={{ width: '45%', height: '10px' }} />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <div className="skeleton" style={{ width: '80px', height: '20px', borderRadius: '9999px' }} />
              <div className="skeleton" style={{ width: '90px', height: '20px', borderRadius: '9999px' }} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="skeleton" style={{ width: '120px', height: '12px' }} />
            <div className="skeleton" style={{ width: '70px', height: '24px', borderRadius: '4px' }} />
          </div>
        </div>
      ))}
    </div>
  );
};
