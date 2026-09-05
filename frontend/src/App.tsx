import React, { useState, useEffect } from 'react';
import { Search, Moon, Sun, Database, Cpu, Layers } from 'lucide-react';

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [searchEngine, setSearchEngine] = useState<'elasticsearch' | 'database'>('elasticsearch');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Navbar */}
      <header
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          padding: '1rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Layers style={{ color: 'var(--accent-primary)', width: 24, height: 24 }} />
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>LinkedIn Talent Explorer</h1>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Dual-Engine Search & Intelligence Platform
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {/* Search Engine Switcher */}
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-primary)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.25rem',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setSearchEngine('elasticsearch')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600,
                background: searchEngine === 'elasticsearch' ? 'var(--accent-primary)' : 'transparent',
                color: searchEngine === 'elasticsearch' ? '#ffffff' : 'var(--text-secondary)',
                transition: 'all 0.15s ease',
              }}
            >
              <Cpu size={14} /> Elasticsearch
            </button>
            <button
              type="button"
              onClick={() => setSearchEngine('database')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600,
                background: searchEngine === 'database' ? 'var(--accent-primary)' : 'transparent',
                color: searchEngine === 'database' ? '#ffffff' : 'var(--text-secondary)',
                transition: 'all 0.15s ease',
              }}
            >
              <Database size={14} /> Database FTS
            </button>
          </div>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            style={{
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.5rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Content Scaffold */}
      <main style={{ flex: 1, padding: '2rem', maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
        <div
          className="glass-panel"
          style={{
            padding: '2rem',
            textAlign: 'center',
            maxWidth: '680px',
            margin: '4rem auto 0',
          }}
        >
          <Search size={40} style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Project Scaffolding Ready</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.6 }}>
            Frontend client initialized with React 18, TypeScript, design tokens, and dual-engine strategy switcher.
          </p>
        </div>
      </main>
    </div>
  );
};

export default App;
