import React from 'react';

interface HighlightTextProps {
  text?: string | null;
  highlight?: string | null;
  className?: string;
}

export const HighlightText: React.FC<HighlightTextProps> = ({ text, highlight, className = '' }) => {
  if (!text) return null;

  // If text already contains backend <mark> tags, render sanitized HTML
  if (text.includes('<mark>') && text.includes('</mark>')) {
    // Only permit <mark> and </mark> tags for strict security
    const sanitized = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/&lt;mark&gt;/g, '<mark class="highlight">')
      .replace(/&lt;\/mark&gt;/g, '</mark>');

    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: sanitized }}
      />
    );
  }

  // If query string is passed, dynamically match and highlight tokens
  if (!highlight || !highlight.trim()) {
    return <span className={className}>{text}</span>;
  }

  const queryTerms = highlight
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 1)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (queryTerms.length === 0) {
    return <span className={className}>{text}</span>;
  }

  const regex = new RegExp(`(${queryTerms.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <span className={className}>
      {parts.map((part, index) =>
        regex.test(part) ? (
          <mark key={index} className="highlight">
            {part}
          </mark>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        )
      )}
    </span>
  );
};
