import type React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  message?: string;
  onRetry: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message = 'An unexpected error occurred while communicating with the search backend.',
  onRetry,
}) => {
  return (
    <div
      role="alert"
      className="glass-panel"
      style={{
        padding: '2.5rem 1.5rem',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid rgba(220, 38, 38, 0.3)',
        background: 'rgba(220, 38, 38, 0.05)',
        margin: '1.5rem 0',
      }}
    >
      <div
        style={{
          width: '54px',
          height: '54px',
          borderRadius: 'var(--radius-full)',
          background: 'rgba(220, 38, 38, 0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1rem',
        }}
      >
        <AlertCircle size={28} style={{ color: '#ef4444' }} />
      </div>

      <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.4rem', color: 'var(--danger)' }}>
        Unable to load search results
      </h3>

      <p
        style={{
          fontSize: '0.875rem',
          color: 'var(--text-secondary)',
          maxWidth: '480px',
          lineHeight: 1.5,
          marginBottom: '1.25rem',
        }}
      >
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="btn-primary"
        style={{ background: '#ae2236', borderColor: '#dc2626' }}
      >
        <RefreshCw size={15} />
        <span>Try Again</span>
      </button>
    </div>
  );
};
