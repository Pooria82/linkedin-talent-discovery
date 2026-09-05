import React, { useState, useRef, useEffect } from 'react';
import { Search, X, History, Sparkles, Loader2 } from 'lucide-react';
import { useSearchHistory } from '../../hooks/useSearchHistory';

interface OmniSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  onSearchSubmit?: (q: string) => void;
  isLoading?: boolean;
  suggestions?: string[];
  placeholder?: string;
}

export const OmniSearchBar: React.FC<OmniSearchBarProps> = ({
  query,
  onQueryChange,
  onSearchSubmit,
  isLoading = false,
  suggestions = [
    'Senior Software Engineer',
    'Machine Learning Engineer',
    'Full Stack Developer',
    'Product Manager',
    'Data Scientist',
    'Cloud Architect',
  ],
  placeholder = 'Search by name, role, skills, company, or keywords... (Press / to focus)',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { history, addTerm, removeTerm, clearHistory } = useSearchHistory();

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Keyboard shortcut '/' to focus search bar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectTerm = (term: string) => {
    onQueryChange(term);
    addTerm(term);
    setIsOpen(false);
    onSearchSubmit?.(term);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (query.trim()) {
        addTerm(query);
      }
      setIsOpen(false);
      onSearchSubmit?.(query);
    }
  };

  const handleClear = () => {
    onQueryChange('');
    inputRef.current?.focus();
  };

  // Filter suggestions matching current input
  const filteredSuggestions = suggestions.filter(
    (s) => !query || s.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 5);

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', maxWidth: '840px', margin: '0 auto' }}>
      {/* Search Input Box */}
      <div
        className="glass-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '0.65rem 1.1rem',
          gap: '0.75rem',
          borderRadius: 'var(--radius-lg)',
          borderColor: isOpen ? 'var(--border-active)' : 'var(--border-subtle)',
          boxShadow: isOpen ? '0 0 0 3px var(--accent-glow), var(--shadow-lg)' : 'var(--shadow-card)',
          transition: 'all 0.2s ease',
        }}
      >
        <Search
          size={20}
          style={{
            color: isOpen ? 'var(--accent-primary)' : 'var(--text-muted)',
            flexShrink: 0,
            transition: 'color 0.15s ease',
          }}
        />

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            onQueryChange(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            fontSize: '1rem',
            color: 'var(--text-primary)',
          }}
          aria-label="Search profiles"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        />

        {/* Loading Spinner */}
        {isLoading && (
          <Loader2
            size={18}
            style={{
              color: 'var(--accent-primary)',
              animation: 'spin 1s linear infinite',
              flexShrink: 0,
            }}
          />
        )}

        {/* Clear Button */}
        {query && !isLoading && (
          <button
            type="button"
            onClick={handleClear}
            className="btn-ghost"
            style={{ padding: '0.25rem', borderRadius: 'var(--radius-full)' }}
            title="Clear search"
          >
            <X size={16} />
          </button>
        )}

        {/* Keyboard Shortcut Indicator */}
        {!query && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.2rem',
              padding: '0.2rem 0.45rem',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-xs)',
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              userSelect: 'none',
            }}
          >
            <span>/</span>
          </div>
        )}
      </div>

      {/* Dropdown for Recent Searches & Suggestions */}
      {isOpen && (
        <div
          className="glass-panel dropdown-animate"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            zIndex: 50,
            padding: '0.75rem',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            maxHeight: '400px',
            overflowY: 'auto',
          }}
        >
          {/* Recent Searches Section */}
          {history.length > 0 && (
            <div style={{ marginBottom: '0.75rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.35rem 0.5rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <History size={13} />
                  <span>Recent Searches</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearHistory();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Clear all
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                {history.map((term, index) => (
                  <div
                    key={`hist-${index}`}
                    onClick={() => handleSelectTerm(term)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.45rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      color: 'var(--text-secondary)',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-tertiary)';
                      e.currentTarget.style.color = 'var(--text-primary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <History size={14} style={{ color: 'var(--text-muted)' }} />
                      <span>{term}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTerm(term);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '0.2rem',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                      title="Remove"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Auto Suggestions Section */}
          {filteredSuggestions.length > 0 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.35rem 0.5rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                <Sparkles size={13} style={{ color: 'var(--accent-primary)' }} />
                <span>Suggested Searches</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                {filteredSuggestions.map((item, index) => (
                  <div
                    key={`sugg-${index}`}
                    onClick={() => handleSelectTerm(item)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.45rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      color: 'var(--text-secondary)',
                      transition: 'background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-tertiary)';
                      e.currentTarget.style.color = 'var(--text-primary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }}
                  >
                    <Search size={14} style={{ color: 'var(--accent-primary)' }} />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
