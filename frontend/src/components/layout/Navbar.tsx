import React from 'react';
import {
  Layers,
  Cpu,
  Database,
  Moon,
  Sun,
} from 'lucide-react';
import { Theme } from '../../hooks/useTheme';

interface NavbarProps {
  theme: Theme;
  onToggleTheme: () => void;
  searchEngine: 'elasticsearch' | 'database';
  onSearchEngineChange: (engine: 'elasticsearch' | 'database') => void;
  isBackendHealthy?: boolean;
  isElasticHealthy?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  theme,
  onToggleTheme,
  searchEngine,
  onSearchEngineChange,
  isBackendHealthy = true,
  isElasticHealthy = false,
}) => {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '0.85rem 2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Brand & Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, #6366f1 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 2px 10px var(--accent-glow)',
          }}
        >
          <Layers size={22} />
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h1 style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              LinkedIn Talent Explorer
            </h1>
            <span
              style={{
                fontSize: '0.65rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                padding: '0.15rem 0.4rem',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--badge-blue-bg)',
                color: 'var(--badge-blue-text)',
                letterSpacing: '0.04em',
              }}
            >
              Enterprise v1.0
            </span>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            High-Performance Dual-Engine Candidate Discovery
          </p>
        </div>
      </div>

      {/* Controls: Engine Switcher, Health & Theme */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
        {/* Backend Health Status Indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.65rem',
            background: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
          }}
          title={isBackendHealthy ? 'API & Storage Online' : 'Backend Degraded'}
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: isBackendHealthy ? '#10b981' : '#f59e0b',
              boxShadow: isBackendHealthy ? '0 0 6px #10b981' : '0 0 6px #f59e0b',
            }}
          />
          <span style={{ fontWeight: 500 }}>{isBackendHealthy ? 'System Online' : 'Degraded'}</span>
        </div>

        {/* Search Engine Switcher */}
        <div
          style={{
            display: 'flex',
            background: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.2rem',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => onSearchEngineChange('elasticsearch')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: 'var(--radius-xs)',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: searchEngine === 'elasticsearch' ? 'var(--accent-primary)' : 'transparent',
              color: searchEngine === 'elasticsearch' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.15s ease',
            }}
            title={
              isElasticHealthy
                ? 'Elasticsearch 8.x Cluster Online'
                : 'Elasticsearch Cluster Unreachable on port 9200 (Auto-fallback to SQLite FTS5)'
            }
          >
            <Cpu size={14} />
            <span>Elasticsearch</span>
            {!isElasticHealthy && (
              <span
                style={{
                  fontSize: '0.62rem',
                  padding: '0.05rem 0.35rem',
                  borderRadius: 'var(--radius-xs)',
                  background: searchEngine === 'elasticsearch' ? 'rgba(255, 255, 255, 0.25)' : 'var(--badge-amber-bg)',
                  color: searchEngine === 'elasticsearch' ? '#ffffff' : 'var(--badge-amber-text)',
                  fontWeight: 700,
                  marginLeft: '0.15rem',
                }}
              >
                Offline
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSearchEngineChange('database')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: 'var(--radius-xs)',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: searchEngine === 'database' ? 'var(--accent-primary)' : 'transparent',
              color: searchEngine === 'database' ? '#ffffff' : 'var(--text-secondary)',
              transition: 'all 0.15s ease',
            }}
          >
            <Database size={14} />
            <span>Database FTS</span>
          </button>
        </div>

        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="btn-secondary"
          style={{
            padding: '0.45rem',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
          }}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  );
};
